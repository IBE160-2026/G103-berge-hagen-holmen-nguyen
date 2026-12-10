# Secrets and API-key review – 10 December 2026

## Scope and result

Reviewed repository main at commit `35592d6959dee6c7637d00a9944aa5e6104180b4` (after QA PR #14). Result: **PASS for the current tracked text snapshot within the patterns checked; historical content review PARTIAL.** No real embedded API keys, private keys or credentials were identified in the scanned text. This is not proof that arbitrary or obfuscated credentials cannot exist.

| Check | Observed result |
|---|---|
| Current repository tree | 488 entries; 417 tracked files; 278 distinct Git blobs; not truncated |
| Current text contents | 219 unique text blobs inspected: 117 matched local supplied archives by full Git blob SHA and 102 read directly via the repository connector |
| Binary assets | 59 unique blobs (images, fonts and compressed files) excluded from the text scan; not independently audited for embedded credentials |
| Credential filename check | No tracked .env other than examples, settings.json, data directory, private-key file or comparable sensitive configuration path matched the current tree filter |
| Configuration examples | All credential fields blank in the three .env.example files; local endpoint examples are non-secret configuration |
| Pattern review | OpenAI, Anthropic, xAI, GitHub, Google, AWS, Tavily, private key headers, credential-bearing URLs and credential-like assignments |
| Findings | Example assignments and deliberately synthetic security-test URL credentials; no confirmed real secret |
| Ignore rules | Root and Vercel .gitignore cover .env and config/settings.json; Vercel also excludes .env.local and data/. Its .vercelignore excludes .env variants, data and config. Consider ignoring all .env.* variants in Git while explicitly allowing .env.example |

No paid API keys were accessed, transmitted to any provider, or tested for validity. The report intentionally omits credential values.

## Historical review

The main history listing contained 59 commits. Eight distinct historical trees were inspected for sensitive filenames, including initial MVP, portable application addition, runtime cleanup and Vercel introduction. Seven of those snapshots showed no matching sensitive paths. The tree at `b23183f2fc1fc655886144c86a54f2151e93b22f` (portable application addition) contained 61 generated JSON cache files under TripWeaver-Norway/data/cache (Avinor, Entur, MET, NOAA, Nominatim, Norges Bank, Open-Meteo and OSRM). They were no longer present in the runtime cleanup snapshot `b2732197072a6da34dc68805cf496f2f82a9d321` or current main. Their presence in Git history is not itself evidence of a credential leak; their full contents and all other historical blob versions have not been exhaustively scanned.

The repository connector does not provide a full local Git clone and limits batch retrieval. Therefore the content scan across every historical commit, branch and tag remains unverified. No history rewrite or key rotation was performed.

## Final local verification

From a complete local clone, fetch all branches and tags and use a maintained secret scanner such as Gitleaks with history mode and redaction enabled (including all refs). For Gitleaks versions supporting the git subcommand, for example:

```sh
git fetch --all --tags
gitleaks git --log-opts="--all" --redact .
```

Check that the clone is not shallow (`git rev-parse --is-shallow-repository`); if necessary fetch the missing history. Review any findings without sharing credential values. Revoke and rotate real exposed credentials before considering history cleanup. Re-run on the final submission commit. This command is a proposed follow-up, not a recorded execution in this environment.

## Checklist implication

The requirement to check the current source for secrets/API keys is supported by this executed review. The stronger assurance of a comprehensive history, image and deployment-environment secret scan remains pending. Previous automated security checks are documented separately in the integrated QA report (14/14 passed); they were not rerun in this review.
