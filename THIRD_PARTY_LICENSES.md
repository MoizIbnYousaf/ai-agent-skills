# Third-party licenses

This package includes work by other people. The rest of it is under the [MIT license](./LICENSE).

## Skills

| Part | Author | License |
| --- | --- | --- |
| `skills/better-accessibility`, `skills/better-colors`, `skills/better-interface`, `skills/better-layout`, `skills/better-motion`, `skills/better-typography`, `skills/better-ui`, `skills/better-writing`, `skills/build-design`, `skills/explain-interface`, `skills/interface-review`, `skills/state-machine`, `skills/variant`, `skills/viewport-audit` | [Jakub Krehel](https://github.com/jakubkrehel/skills) | MIT |
| `skills/code-review`, `skills/codebase-design`, `skills/diagnosing-bugs`, `skills/domain-modeling`, `skills/grilling`, `skills/handoff`, `skills/improve-codebase-architecture`, `skills/pr`, `skills/prototype`, `skills/research`, `skills/retro`, `skills/tdd`, `skills/teach`, `skills/wayfinder`, `skills/wizard`, `skills/writing-for-agents` | [Matt Pocock](https://github.com/mattpocock/skills) | MIT |
| `skills/architect`, `skills/arena`, `skills/benchmark-checklist`, `skills/blast-radius`, `skills/bro`, `skills/correct`, `skills/create-formal-verification-skill`, `skills/create-verification-skill`, `skills/figure-it-out`, `skills/how`, `skills/in-your-own-words`, `skills/interrogate`, `skills/ketchup`, `skills/ketchup-video`, `skills/maintain-verification-skill`, `skills/no-comments`, `skills/no-prose`, `skills/recall`, `skills/reflect`, `skills/reframe`, `skills/sharpen`, `skills/show-me-your-work`, `skills/statechart`, `skills/technical-writing`, `skills/typescript-best-practices`, `skills/unslop`, `skills/why` | [Lauren Tan](https://github.com/cursor/plugins/tree/main/pstack), at Cursor | MIT |
| `skills/thermo-nuclear-code-quality-review` | [Cursor](https://github.com/cursor/plugins/tree/main/cursor-team-kit) | MIT |
| `skills/extract-taste`, `skills/find-references` | [Julien Thibeaut](https://github.com/ibelick/skills) | MIT |
| `skills/prune-tests`, `skills/untangle-codebase` | [Maze](https://github.com/caldoai/skills) | MIT |
| `skills/vision` | [kunchenguid](https://github.com/kunchenguid/vision) | MIT |
| `skills/readme` | [Josh Pigford](https://github.com/Shpigford) | MIT |
| `skills/empirical-research` | [ychampion](https://github.com/ychampion/ystack), after an idea of Lauren Tan | MIT |
| `skills/socratic-tutor` | [Jane Street](https://github.com/janestreet/agent_skills) | MIT |
| `skills/gh-pr-artifact` | [GitHub](https://github.com/github/gh-pr-artifact) | MIT |
| `skills/frontend-design` | [Anthropic](https://github.com/anthropics/skills) | Apache-2.0 |
| `skills/deep-research` | [Google](https://github.com/google-gemini/demolab) | Apache-2.0 |
| `skills/extract-taste/canvas/annotate.js` | [Neueface](https://github.com/Neueface/annotate) | MIT |

Each folder has the license of its author. `skills.json` says from which commit a copy is, and under `syncMode` whether its text is the author's (`snapshot`) or was changed here (`adapted`). The Git history holds the author's own files first and the changes after them, except for `readme` and `empirical-research`, which came here already changed. `deep-research`, under the Apache License, was changed too: its steps no longer depend on one agent, and its limits and the place of its output are different.

Skills that install from their authors' repositories are not part of this package and keep their own licenses.

## The program

The programs in `npm/` are written in [Blood](https://github.com/anomalyco/blood) and contain parts of its standard library and packages, with some work by others. The ones for Linux also hold a C library, because they use none from the system.

| Part | Author | License |
| --- | --- | --- |
| Blood's runtime, standard library and packages | [Anomaly](https://github.com/anomalyco/blood) | MIT |
| Character data for the width and case of text | [Unicode, Inc.](https://www.unicode.org/) | Unicode License V3 |
| Table of image placeholders | Mitchell Hashimoto and [Ghostty](https://github.com/ghostty-org/ghostty) contributors | MIT |
| Table for sines and cosines | Sun Microsystems, [FDLIBM](https://www.netlib.org/fdlibm/) | FDLIBM notice |
| Linux: the C library | Rich Felker and others, [musl](https://musl.libc.org/) 1.2.5 | MIT |
| Linux: start-up code and arithmetic | [LLVM](https://llvm.org/) contributors, in part through Rust's [compiler-builtins](https://github.com/rust-lang/compiler-builtins) | Apache-2.0 with LLVM exceptions, and MIT |
| Linux: rounding | Jorge Aparicio and others, Rust's [libm](https://github.com/rust-lang/compiler-builtins/tree/main/libm) | MIT |
| Windows: start-up code of the C runtime | Microsoft | [Visual Studio's terms for code that may be distributed](https://visualstudio.microsoft.com/license-terms/) |

The terminal browser of versions 5.0 to 5.2 was built with [tui](https://github.com/vercel-labs/tui) by Vercel. The browser in version 6 looks and works the same, without it.

## MIT

Copyright (c) 2026 Jakub Krehel (the skills named above)

Copyright (c) 2026 Matt Pocock (the skills named above)

Copyright (c) 2026 Lauren Tan (the skills named above)

Copyright (c) 2026 Cursor (`thermo-nuclear-code-quality-review`)

Copyright (c) 2026 Julien Thibeaut (`extract-taste`, `find-references`)

Copyright (c) 2026 Maze (`prune-tests`, `untangle-codebase`)

Copyright (c) 2026 kunchenguid (`vision`)

Copyright (c) 2025 Josh Pigford (`readme`)

Copyright (c) 2026 ychampion (`empirical-research`)

Copyright (c) 2026 Jane Street Group, LLC (`socratic-tutor`)

Copyright GitHub, Inc. (`gh-pr-artifact`)

Copyright (c) Neueface (`annotate.js`)

Copyright (c) 2026 Anomaly (Blood)

Copyright (c) Mitchell Hashimoto and Ghostty contributors

Copyright (c) 2005-2020 Rich Felker, et al. (musl)

Copyright (c) 1999-2019 Arm Limited (copying memory, in musl for arm64)

Copyright (c) 2009-2016 by the contributors listed in [CREDITS.TXT](https://github.com/llvm/llvm-project/blob/main/compiler-rt/CREDITS.TXT) (LLVM's compiler-rt)

Copyright (c) 2018 Jorge Aparicio (libm)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Unicode License V3

```text
UNICODE LICENSE V3

COPYRIGHT AND PERMISSION NOTICE

Copyright © 1991-2026 Unicode, Inc.

NOTICE TO USER: Carefully read the following legal agreement. BY
DOWNLOADING, INSTALLING, COPYING OR OTHERWISE USING DATA FILES, AND/OR
SOFTWARE, YOU UNEQUIVOCALLY ACCEPT, AND AGREE TO BE BOUND BY, ALL OF THE
TERMS AND CONDITIONS OF THIS AGREEMENT. IF YOU DO NOT AGREE, DO NOT
DOWNLOAD, INSTALL, COPY, DISTRIBUTE OR USE THE DATA FILES OR SOFTWARE.

Permission is hereby granted, free of charge, to any person obtaining a
copy of data files and any associated documentation (the "Data Files") or
software and any associated documentation (the "Software") to deal in the
Data Files or Software without restriction, including without limitation
the rights to use, copy, modify, merge, publish, distribute, and/or sell
copies of the Data Files or Software, and to permit persons to whom the
Data Files or Software are furnished to do so, provided that either (a)
this copyright and permission notice appear with all copies of the Data
Files or Software, or (b) this copyright and permission notice appear in
associated Documentation.

THE DATA FILES AND SOFTWARE ARE PROVIDED "AS IS", WITHOUT WARRANTY OF ANY
KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF
THIRD PARTY RIGHTS.

IN NO EVENT SHALL THE COPYRIGHT HOLDER OR HOLDERS INCLUDED IN THIS NOTICE
BE LIABLE FOR ANY CLAIM, OR ANY SPECIAL INDIRECT OR CONSEQUENTIAL DAMAGES,
OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS,
WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION,
ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THE DATA
FILES OR SOFTWARE.

Except as contained in this notice, the name of a copyright holder shall
not be used in advertising or otherwise to promote the sale, use or other
dealings in these Data Files or Software without prior written
authorization of the copyright holder.
```

## FDLIBM

```text
Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.

Developed at SunSoft, a Sun Microsystems, Inc. business.
Permission to use, copy, modify, and distribute this
software is freely granted, provided that this notice
is preserved.
```

## Apache License 2.0

For the skills of Anthropic and Google, and LLVM's code. The exceptions for LLVM's code are at the end.

```text
                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.
```

### LLVM exceptions

```text
As an exception, if, as a result of your compiling your source code, portions
of this Software are embedded into an Object form of such source code, you
may redistribute such embedded portions in such Object form without complying
with the conditions of Sections 4(a), 4(b) and 4(d) of the License.

In addition, if you combine or link compiled forms of this Software with
software that is licensed under the GPLv2 ("Combined Software") and if a
court of competent jurisdiction determines that the patent provision (Section
3), the indemnity provision (Section 9) or other Section of the License
conflicts with the conditions of the GPLv2, you may retroactively and
prospectively choose to deem waived or otherwise exclude such Section(s) of
the License, but only in their entirety and only with respect to the Combined
Software.
```
