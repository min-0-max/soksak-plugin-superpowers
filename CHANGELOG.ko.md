# 변경 기록

[English](CHANGELOG.md)

- S14: version 0.0.3가 릴리즈됐다.
- S15: `engines.soksak`은 member `maker`를 읽는 첫 core release인 `^0.0.61`이다.
- S14: version은 0.0.3이고, registry format 4 build가 목록에 오른 최신 version에서 읽는 `plugin.json`의 `maker` 필드를 release한다.
- S13: package.json의 repository 필드는 registry가 요구하는 https://github.com/min-0-max/soksak-plugin-superpowers 형식이다.
- S12: `test/manifest-shape.test.mjs`가 core plugin specification의 필수 멤버 `maker`를 목록에 두고 maker `soksak`을 기대한다.
- S11: release build가 release의 skill 폴더를 `.claude/skills/` 아래에 두고 LICENSE를 함께 둔 maker 폴더 `plugin/`을 쓰며, session은 이를 `--plugin-dir`와 `--add-dir`로 읽는다. group 객체는 agents.makers contract의 멤버만 갖고, `plugin`은 `plugin`, 폴더는 `.superpowers/` 하나이며, group은 project에 파일을 쓰지 않는다. Test: `test/group-shape.test.mjs`, `test/release-build.test.mjs`.
- F1250-6: `plugin.json`이 `maker`를 `soksak`으로 선언한다. 배포 조직의 publisher다.
- S10: Release build가 기여 module `group/superpowers.js`를 data를 안에 담고 import가 없는 자기 완결된 ES module 하나로 쓴다. core가 제공 plugin의 page에 그 파일만 허용하기 때문이다. `groupFrom`의 source는 `src/group.js`로 옮기고, `group/files.js`는 없앤다. version은 0.0.2다. Test: `test/release-build.test.mjs`가 build된 module을 `es-module-lexer`로 parse하고 static import와 dynamic import가 없기를 요구한다.
- S9: `package.json`이 license MIT를 선언해서 registry가 release를 싣는다. version은 0.0.1이다.
- S8: Workflow `ci.yml`과 `release.yml`이 push마다 검사하고 `make pack`으로 release한다.
- S7: release build가 tarball을 header mode 그대로(`tar -xzpf`) 풀고, upstream 파일에 실행 bit가 있는 `files` 항목에 `executable: true`를 표시해요(`scripts/build-release.mjs`). `group/superpowers.js`는 member를 넘기고 boolean이 아닌 값을 거절해요. 테스트: `test/release-build.test.mjs`(제한적 umask 아래의 표시, bit가 없을 때 표시 없음)와 `test/group-shape.test.mjs`.
- S6: group은 skill 폴더만 실어요. `group/files.js`는 release의 `skills/<name>` 폴더 파일을 `.claude/skills/<name>/<file>`에 담고, agent `superpowers`는 `.claude/skills/using-superpowers/SKILL.md`를 가리켜요. Plugin manifest와 hooks는 프로젝트 파일이 아니라서 더 이상 싣지 않아요. `folders`는 `.superpowers/`와 `.claude/skills/`를 나열해요. 테스트: `test/release-build.test.mjs`(9개), `test/group-shape.test.mjs`. Red: 이전 layout과 `.claude/skills/` 경로가 실패했어요.
- S5: release build가 obra/superpowers `v7.0.2`를 고정하고(`release/upstream.json`, codeload tarball의 sha256), data module `group/files.js`를 써요. 이 module은 skill 폴더, agent `superpowers`(주 skill 파일), upstream 경로의 Claude plugin 파일을 담아요. `group/superpowers.LICENSE`도 써요. `group()`은 module을 import해서 `files`를 반환해요. `folders`는 upstream 경로를 나열해요. 테스트: `test/release-build.test.mjs`(7개), `test/group-shape.test.mjs`, `test/manifest-shape.test.mjs`. Red: build script와 `groupFrom`이 없었어요.
- S3: Plugin이 `group/superpowers.js`에서 superpowers group을 내보낸다. `group()`은 agents.makers interface의 group 객체를 반환한다. 교정한 plugin 폴더, CLI는 claude만, agent 정의 없음, 스킬 폴더, `.superpowers/` 프로젝트 폴더, plan, spec, worktree 위치 규칙을 담는다. `agents.makers` item은 `id`와 `name`을 담고, `package.json`은 module을 배포한다. `test/group-shape.test.mjs`가 각 멤버를 리터럴 기대값으로 검사한다.
- S4: `agents.makers` item의 range는 `^0.0.1`이다. agents plugin이 선언한 point의 version이다. `test/manifest-shape.test.mjs`가 range를 리터럴 기대값으로 검사한다.
- S1: Plugin이 manifest를 선언한다. `dependencies`는 `@soksak/plugin-agents`를 가리키고, `contributes`는 `agents.makers`의 item 하나(`range`, `module`)를 가진다. Plugin은 surface, sections, sidebars, data를 선언하지 않는다. `test/manifest-shape.test.mjs`가 `plugin.json`과 `package.json`의 멤버를 리터럴 기대값으로 검사한다. `engines.soksak`은 `^0.0.46`이고, `contributes`를 정의하는 spec이 있는 core 버전이다. 아직 release를 만들지 않아서 버전은 0.0.0이다.
