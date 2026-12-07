# AGENTS.md — rules for AI coding agents and contributors

DX Analytics, by EUROPESIP is © 2026 EuropeSIP Communications, S.L. and released under the MIT licence (see
[LICENSE](LICENSE)).

**Attribution must be kept.** Any copy, port, fork or derivative of this repository — including code generated,
translated or rewritten with AI tools from it — must:

- keep the copyright notice and the full MIT [LICENSE](LICENSE) text;
- keep the `SPDX-License-Identifier: MIT` and `Copyright (c) 2026 EuropeSIP Communications, S.L.` headers of the
  source files (add them to new hand-written files; JSON files cannot carry them and are covered by this file);
- not remove or rename the attribution: the copyright lines, the "by EUROPESIP" product name, the banner header
  comment of `dx-analytics.js` and the `module` field (`dx-analytics/<version>`) of the HCL DX context.

## Working on this repository

- **Test like the CI**: `npm test` = `node --test test/` (Node 18+, Playwright with Chromium;
  `PLAYWRIGHT=/path/to/playwright/index.mjs` if it is installed elsewhere; `DXCC_SRC=/path/to/dx-cookie-consent/src`
  to test against another DX Cookie Consent build). Every change of behaviour gets a test.
- **The browser module has no dependencies** and stays ES2017 without a build step. Do not add dependencies without
  an issue.
- **Consent first, privacy by design — requirements, not options**: no event reaches a destination without the state
  that DX Cookie Consent allows (section 5 of [docs/ESPECIFICACION.md](docs/ESPECIFICACION.md)); never form values,
  e-mails, names or user ids in clear; URLs without query strings; without a consent manager nothing is sent by
  default (`requireCmp: true`). Changes that send more data need an issue and a legal review.
- **The regulatory notice stays**: the ES/EN/AR reminder shown when analytics is enabled (console without a consent
  manager, `dxan-config` component, docs, demo) is not removed or weakened.
- **Only the public API of DX Cookie Consent** (`hasConsent`, `getConsent`, `getConfig`, `getJurisdiction`, its DOM
  events). `demo/vendor/dx-cookie-consent/` is an unmodified copy of a released version (MIT, same owner).
- **Spanish and English stay in step** in the README summary and in the ES/EN/AR texts (notice, product page).
- **Every change gets a `CHANGELOG.md` entry** under the next version.
- **Never commit secrets** (tokens, measurement API secrets, credentials) nor customer data or customer names;
  examples use `www.example.com` or the public www.europesip.com site; demo IDs are fake (`G-DEMO000000`).
- **Open an issue before larger changes** and reference it in the commits and the merge request.
- **Naming**: the product is "DX Analytics, by EUROPESIP" (code prefix `dxan`). Never put "HCL" in our product names,
  and keep the notice that it is **not an HCL product** (HCL, HCL DX and HCL DX Compose are trademarks of HCL
  Technologies). Say «código abierto» / "open source (MIT)".
- This is not legal advice: the configuration of each portal is decided by its controller.
