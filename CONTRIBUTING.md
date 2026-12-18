# Contributing to Damascus Experiments

Thanks for your interest. Damascus is at an early stage, so the codebase and these guidelines will change quickly.

## Before you start

For anything larger than a small fix, please open an issue first and describe what you'd like to change. That way nobody spends time on work that clashes with the plan.

## Sign off your commits

Every commit must be signed off under the [Developer Certificate of Origin](https://developercertificate.org/) (DCO). Signing off states that you wrote the change, or otherwise have the right to submit it under this project's licenses.

Add the sign-off with `-s`:

```sh
git commit -s -m "fix: keep the variant cookie on subdomains"
```

This adds a line like `Signed-off-by: Your Name <you@example.com>` to the commit message. It must use your real name and an email address you can be reached at; GitHub's no-reply address is fine. Pull requests with unsigned commits can't be merged.

Forgot to sign off? `git commit --amend -s` fixes the last commit, and `git rebase --signoff main` fixes every commit on your branch.

## Commit messages

Use this format:

```
<type>: <description>

<optional body>
```

Types: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `perf`, `ci`.

## Licensing of contributions

- Changes outside `ee/` are contributed under the [MIT license](LICENSE).
- Changes inside `ee/` are contributed under the [commercial license](ee/LICENSE) that covers that directory.

## Security problems

Please don't open a public issue for a security problem. See [SECURITY.md](SECURITY.md).
