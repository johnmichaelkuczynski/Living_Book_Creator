---
name: Security-locked dependency installs
description: Why incremental installation alone does not establish that clean post-merge setup can succeed.
---

After repairing a package-firewall rejection, validate the actual clean-install post-merge script, not just an incremental package installation.

**Why:** An incremental installation succeeded using existing packages, while the next clean installation exposed a different blocked transitive package. Existing local installations can conceal tarball download failures.

**How to apply:** Resolve blocked dependencies to permitted patched releases through the configured registry, retain the firewall, and rerun the configured setup including its lockfile install and build. Do not treat cached dependency availability as evidence that a fresh environment can reproduce the installation.
