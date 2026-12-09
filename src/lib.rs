mod stack;

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use squadron_extension_api::{Agent, Extension, Request, host, squadron_extension};
use stack::{Npm, Pkg, Version};
use std::time::{SystemTime, UNIX_EPOCH};

struct Stack;

const COMPOSER: &str = "composer:2.11.3@sha256:faffbcaa22e8687143d4d26d474105f78a9ab13cd2835e3292b52d2768d75e50";
const NODE: &str = "node:22.24.0-slim@sha256:bb1bfa8eeb0ecbb463fc52f1b689d147b73f53cc57ab6cf0d22eb27504e27070";
const COMPOSER_AUDIT: &str = r#"mkdir -p /tmp/app && cd /tmp/app && php -r 'foreach (json_decode(stream_get_contents(STDIN), true) as $n => $c) if ($c !== "") file_put_contents($n, $c);' && composer audit --locked --format=json --no-interaction"#;
const NPM_AUDIT: &str = r#"mkdir -p /tmp/app && cd /tmp/app && node -e 'const fs = require("fs"); for (const [n, c] of Object.entries(JSON.parse(fs.readFileSync(0, "utf8")))) if (c) fs.writeFileSync(n, c)' && npm audit --json --package-lock-only"#;
const NOT_GIT: &str = "This folder is not a git repository.";

fn en() -> bool {
    host::lang() != "fr"
}

macro_rules! t {
    ($fr:literal, $en:literal $(, $a:expr)*) => {
        if en() { format!($en $(, $a)*) } else { format!($fr $(, $a)*) }
    };
}

#[derive(Serialize, Deserialize, Clone, Default)]
struct Report {
    at: u64,
    versions: Vec<Version>,
    composer: Option<Vec<Pkg>>,
    abandoned: Vec<(String, String)>,
    npm: Option<Npm>,
    notes: Vec<String>,
}

const DAY: u64 = 86_400_000;

fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64)
}

fn get<T: serde::de::DeserializeOwned + Default>(key: &str) -> T {
    host::state_get(key).and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default()
}

fn put<T: Serialize>(key: &str, value: &T) {
    host::state_set(key, serde_json::to_string(value).ok().as_deref());
}

fn git(dir: &str, args: &[&str]) -> String {
    let args: Vec<String> = args.iter().map(|s| s.to_string()).collect();
    host::exec("git", &args, Some(dir)).ok().filter(|o| o.code == 0).map(|o| o.stdout).unwrap_or_default()
}

fn first_lines(text: &str) -> String {
    text.lines().map(str::trim).filter(|l| !l.is_empty() && !l.contains("Pulling") && !l.contains("Download") && !l.contains("Digest:") && !l.contains("Status:")).take(4).collect::<Vec<_>>().join(" ")
}

fn docker(image: &str, script: &str, files: &Value) -> Result<String, String> {
    let args: Vec<String> = ["run", "--rm", "-i", "-u", "65534:65534", "-e", "HOME=/tmp", "-e", "COMPOSER_HOME=/tmp/composer", "--entrypoint", "sh", image, "-c", script].iter().map(|s| s.to_string()).collect();
    let out = host::exec_input("docker", &args, None, &files.to_string())?;
    Ok(format!("{}\n{}", out.stdout, out.stderr))
}

fn scan(folder: &str) -> Result<Report, String> {
    let root = git(folder, &["rev-parse", "--show-toplevel"]).trim().to_string();
    if root.is_empty() {
        return Err(NOT_GIT.into());
    }
    let show = |file: &str| git(&root, &["show", &format!("HEAD:{file}")]);
    let (lando, composer, lock, nvmrc, package, npm_lock) = (show(".lando.yml"), show("composer.json"), show("composer.lock"), show(".nvmrc"), show("package.json"), show("package-lock.json"));
    let mut r = Report { at: now(), ..Default::default() };
    let found = stack::versions(&stack::Files { lando: &lando, composer: &composer, lock: &lock, nvmrc: &nvmrc, package: &package });
    let days = (now() / DAY) as i64;
    let (today, soon) = (stack::date(days), stack::date(days + 180));
    let requests: Vec<Request> = found.iter().map(|(p, _, _)| Request { method: "GET".into(), url: format!("https://endoflife.date/api/{p}.json"), headers: vec![], body: None }).collect();
    for ((product, label, version), answer) in found.iter().zip(host::fetch_many(&requests)) {
        let cycles: Value = answer.ok().filter(|a| a.status == 200).and_then(|a| serde_json::from_str(&a.body).ok()).unwrap_or_default();
        r.versions.push(stack::eol(&cycles, product, label, version, &today, &soon));
    }
    if !lock.is_empty() {
        match docker(COMPOSER, COMPOSER_AUDIT, &json!({ "composer.json": composer, "composer.lock": lock })) {
            Ok(out) => match stack::composer_audit(&out, &lock) {
                Some((pkgs, abandoned)) => {
                    r.composer = Some(pkgs);
                    r.abandoned = abandoned;
                }
                None => r.notes.push(format!("composer audit could not run: {}", first_lines(&out))),
            },
            Err(e) => r.notes.push(format!("composer audit could not run: {e}")),
        }
    }
    if !npm_lock.is_empty() {
        match docker(NODE, NPM_AUDIT, &json!({ "package.json": package, "package-lock.json": npm_lock })) {
            Ok(out) => match stack::npm_audit(&out) {
                Some(n) => r.npm = Some(n),
                None => r.notes.push(format!("npm audit could not run: {}", first_lines(&out))),
            },
            Err(e) => r.notes.push(format!("npm audit could not run: {e}")),
        }
    }
    Ok(r)
}

fn ids(r: &Report) -> Vec<String> {
    let mut out: Vec<String> = r.composer.iter().flatten().flat_map(|p| p.advisories.iter().map(|a| a.id.clone())).collect();
    out.extend(r.npm.iter().flat_map(|n| n.packages.iter().map(|p| format!("npm:{}:{}", p.name, p.severity))));
    out.extend(r.versions.iter().filter(|v| v.status == "eol").map(|v| format!("eol:{}:{}", v.product, v.cycle)));
    out
}

fn scan_and_save(folder: &str, notify: bool) -> Result<Report, String> {
    let report = scan(folder)?;
    let key = format!("scan:{folder}");
    let before: Option<Report> = host::state_get(&key).and_then(|s| serde_json::from_str(&s).ok());
    let mut folders: Vec<String> = get("folders");
    folders.retain(|f| f != folder);
    folders.push(folder.to_string());
    while folders.len() > 20 {
        let gone = folders.remove(0);
        host::state_set(&format!("scan:{gone}"), None);
        host::state_set(&format!("unread:{gone}"), None);
    }
    put("folders", &folders);
    put(&key, &report);
    if let Some(before) = before.filter(|_| notify) {
        let old = ids(&before);
        let fresh = ids(&report).into_iter().filter(|i| !old.contains(i)).count();
        if fresh > 0 {
            let name = folder.rsplit('/').next().unwrap_or(folder);
            host::notify(&t!("Santé de la stack · {}", "Stack health · {}", name), &if fresh > 1 { t!("{} nouvelles alertes\u{a0}: failles ou fin de vie.", "{} new alerts: vulnerabilities or end of life.", fresh) } else { t!("Une nouvelle alerte\u{a0}: faille ou fin de vie.", "One new alert: a vulnerability or an end of life.") });
            let unread: u64 = get::<u64>(&format!("unread:{folder}")) + fresh as u64;
            put(&format!("unread:{folder}"), &unread);
            host::set_project_badge("stack", folder, Some(&unread.to_string()));
        }
    }
    Ok(report)
}

fn tick() {
    let folders: Vec<String> = get("folders");
    let due = folders.iter().find(|f| get::<Report>(&format!("scan:{f}")).at + DAY < now()).cloned();
    if let Some(folder) = due {
        let _ = scan_and_save(&folder, true);
        host::set_timer(60);
    } else {
        host::set_timer(3600);
    }
}

fn select(r: &Report, only: &[String]) -> Report {
    let has = |key: String| only.contains(&key);
    Report {
        versions: r.versions.iter().filter(|v| has(format!("v:{}", v.product))).cloned().collect(),
        composer: r.composer.as_ref().map(|p| p.iter().filter(|p| has(format!("c:{}", p.name))).cloned().collect()),
        abandoned: r.abandoned.iter().filter(|(n, _)| has(format!("a:{n}"))).cloned().collect(),
        npm: r.npm.as_ref().map(|n| Npm { counts: vec![], packages: n.packages.iter().filter(|p| has(format!("n:{}", p.name))).cloned().collect() }),
        ..r.clone()
    }
}

fn fix_text(r: &Report) -> String {
    let mut parts = vec!["Update what follows to fix the known vulnerabilities and leave the versions at or near their end of life, keeping the same major versions when possible. Then check that the project works: tests, cache, build.".to_string()];
    if let Some(pkgs) = r.composer.as_ref().filter(|p| !p.is_empty()) {
        let lines: Vec<String> = pkgs
            .iter()
            .map(|p| {
                let a: Vec<String> = p.advisories.iter().map(|a| [a.title.clone(), a.cve.clone(), a.severity.clone()].into_iter().filter(|x| !x.is_empty()).collect::<Vec<_>>().join(", ")).collect();
                format!("- {} {}: {}", p.name, p.version, a.join("; "))
            })
            .collect();
        parts.push(format!("composer audit:\n{}", lines.join("\n")));
    }
    if !r.abandoned.is_empty() {
        let names: Vec<String> = r.abandoned.iter().map(|(n, by)| if by.is_empty() { format!("{n} (no replacement named)") } else { format!("{n} (use {by})") }).collect();
        parts.push(format!("Abandoned Composer packages to replace: {}.", names.join(", ")));
    }
    if let Some(n) = r.npm.as_ref().filter(|n| !n.packages.is_empty()) {
        let counts: Vec<String> = n.counts.iter().filter(|(_, c)| *c > 0).map(|(k, c)| format!("{c} {k}")).collect();
        let names: Vec<String> = n.packages.iter().map(|p| format!("{} ({}, {})", p.name, p.severity, if p.direct { "direct" } else { "transitive" })).collect();
        parts.push(format!("npm audit: {}{}.", if counts.is_empty() { String::new() } else { format!("{}. ", counts.join(", ")) }, names.join(", ")));
    }
    let old: Vec<String> = r.versions.iter().filter(|v| v.status == "eol" || v.status == "soon").map(|v| format!("{} {} (end of life {})", v.label, v.version, if v.eol.is_empty() { "unknown" } else { &v.eol })).collect();
    if !old.is_empty() {
        parts.push(format!("Versions at or near their end of life: {}.", old.join(", ")));
    }
    if !r.notes.is_empty() {
        parts.push(format!("Not checked: {}", r.notes.join(" ")));
    }
    parts.join("\n\n")
}

fn post(message: Value) {
    host::panel_post("main", &message.to_string());
}

fn answer(kind: &str, agent: &Agent, m: &Value) -> Result<Value, String> {
    Ok(match kind {
        "ready" => {
            put(&format!("unread:{}", agent.project), &0u64);
            host::set_project_badge("stack", &agent.project, None);
            let report: Option<Report> = host::state_get(&format!("scan:{}", agent.project)).and_then(|s| serde_json::from_str(&s).ok());
            json!({ "type": "report", "report": report })
        }
        "scan" => {
            let report = scan_and_save(&agent.project, false).map_err(|e| if e == NOT_GIT { t!("Ce dossier n’est pas un dépôt git.", "This folder is not a git repository.") } else { e })?;
            json!({ "type": "report", "report": report })
        }
        "fix" => {
            let report: Report = get(&format!("scan:{}", agent.project));
            let only: Vec<String> = m["only"].as_array().into_iter().flatten().filter_map(|v| v.as_str().map(String::from)).collect();
            let report = if only.is_empty() { Report { abandoned: vec![], ..report } } else { select(&report, &only) };
            let draft = json!({ "name": t!("Mise à jour de sécurité", "Security update"), "text": fix_text(&report), "goal": "The listed updates are done and the project works." });
            host::open_new_agent(&agent.id, &draft.to_string());
            json!({ "type": "opened" })
        }
        _ => return Err(format!("Unknown request {kind}.")),
    })
}

impl Extension for Stack {
    fn on_event(name: String, agent: Option<Agent>, data: String) {
        match name.as_str() {
            "started" => {
                host::set_badge("stack", None);
                host::set_timer(120);
            }
            "timer" => tick(),
            "panel.message" => {
                let data: Value = serde_json::from_str(&data).unwrap_or_default();
                let m = &data["message"];
                let Some(agent) = agent else { return };
                let kind = m["type"].as_str().unwrap_or_default();
                let mut reply = answer(kind, &agent, m).unwrap_or_else(|e| json!({ "type": "error", "message": e }));
                reply["to"] = m["to"].clone();
                post(reply);
            }
            _ => {}
        }
    }

    fn call_tool(name: String, _input: String, agent: Option<Agent>) -> Result<String, String> {
        let agent = agent.ok_or("Call this tool from an agent started by Squadron.")?;
        if name != "report" {
            return Err(format!("Unknown tool {name}."));
        }
        let report = scan_and_save(&agent.project, false)?;
        let versions: Vec<String> = report.versions.iter().map(|v| format!("{} {}: {}{}", v.label, v.version, v.status, if v.eol.is_empty() { String::new() } else { format!(" (end of life {})", v.eol) })).collect();
        Ok(format!("Versions:\n{}\n\n{}", versions.join("\n"), fix_text(&report)))
    }
}

squadron_extension!(Stack);

#[cfg(test)]
mod tests {
    use super::*;
    use stack::{Advisory, NpmPkg};

    fn report() -> Report {
        Report {
            at: 1,
            versions: vec![
                Version { product: "php".into(), label: "PHP".into(), version: "8.1".into(), cycle: "8.1".into(), eol: "2025-12-31".into(), status: "eol".into(), ..Default::default() },
                Version { product: "symfony".into(), label: "Symfony".into(), version: "6.4.12".into(), status: "ok".into(), ..Default::default() },
            ],
            composer: Some(vec![
                Pkg { name: "twig/twig".into(), version: "v3.8.0".into(), advisories: vec![Advisory { id: "PKSA-1".into(), title: "Sandbox bypass".into(), severity: "high".into(), ..Default::default() }] },
                Pkg { name: "league/commonmark".into(), version: "2.4.1".into(), advisories: vec![] },
            ]),
            abandoned: vec![("swiftmailer/swiftmailer".into(), "symfony/mailer".into())],
            npm: Some(Npm { counts: vec![("high".into(), 2)], packages: vec![NpmPkg { name: "axios".into(), severity: "high".into(), direct: true, fix: true }, NpmPkg { name: "ws".into(), severity: "high".into(), direct: false, fix: true }] }),
            notes: vec![],
        }
    }

    #[test]
    fn select_keeps_only_the_picked_lines() {
        let r = select(&report(), &["v:php".into(), "c:twig/twig".into(), "n:ws".into(), "a:swiftmailer/swiftmailer".into()]);
        assert_eq!(r.versions.len(), 1);
        assert_eq!(r.composer.unwrap().iter().map(|p| p.name.as_str()).collect::<Vec<_>>(), ["twig/twig"]);
        assert_eq!(r.npm.unwrap().packages.iter().map(|p| p.name.as_str()).collect::<Vec<_>>(), ["ws"]);
        assert_eq!(r.abandoned.len(), 1);
    }

    #[test]
    fn fix_text_lists_what_was_picked() {
        let text = fix_text(&select(&report(), &["n:axios".into(), "a:swiftmailer/swiftmailer".into()]));
        assert!(text.contains("npm audit: axios (high, direct)."));
        assert!(text.contains("swiftmailer/swiftmailer (use symfony/mailer)"));
        assert!(!text.contains("twig") && !text.contains("PHP"));
        let all = fix_text(&Report { abandoned: vec![], ..report() });
        assert!(all.contains("- twig/twig v3.8.0: Sandbox bypass, high"));
        assert!(all.contains("PHP 8.1 (end of life 2025-12-31)") && !all.contains("Symfony"));
        assert!(all.contains("npm audit: 2 high. axios") && !all.contains("Abandoned"));
    }
}
