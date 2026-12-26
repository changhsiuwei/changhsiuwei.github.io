import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const scriptSource = readFileSync(new URL("./sidepanel.js", import.meta.url), "utf8");

function productionFunction(name) {
  const start = scriptSource.indexOf(`function ${name}(`);
  if (start < 0) throw new Error(`Missing production function: ${name}`);
  const next = scriptSource.indexOf("\nfunction ", start + 1);
  return scriptSource.slice(start, next < 0 ? scriptSource.length : next);
}

const sandbox = {
  crypto: { randomUUID: () => "test-layout" },
  state: { currentPath: "", pendingUploads: new Map() }
};
vm.runInNewContext([
  "const state = this.state;",
  productionFunction("isProtectedLayoutLine"),
  productionFunction("splitTableRow"),
  productionFunction("parseTable"),
  productionFunction("findFencedDivEnd"),
  productionFunction("parseActivityGrid"),
  productionFunction("cleanActivityField"),
  productionFunction("serializeActivityGrid"),
  productionFunction("parseActivityIntro"),
  productionFunction("serializeActivitiesBody"),
  productionFunction("parseHomePage"),
  productionFunction("serializeHomePage"),
  productionFunction("parseAboutPage"),
  productionFunction("serializeAboutPage"),
  productionFunction("parsePublicationsPage"),
  productionFunction("serializePublicationsPage"),
  productionFunction("parseStudentsPage"),
  productionFunction("serializeStudentsPage"),
  productionFunction("serializeSectionHub"),
  productionFunction("previewAssetUrl"),
  productionFunction("unquoteYaml"),
  productionFunction("readYamlScalar"),
  productionFunction("setYamlScalar"),
  productionFunction("removeYamlField"),
  productionFunction("protectLayoutSyntax"),
  productionFunction("uniqueIndexOf"),
  productionFunction("applyEditorDeltaToSource"),
  productionFunction("escapeHtml"),
  productionFunction("inlineMarkdownPreview"),
  productionFunction("applyEditorChangesToSource"),
  productionFunction("extractYouTubeId"),
  productionFunction("moveArrayItem"),
  productionFunction("normalizePathForStats"),
  productionFunction("viewsFor"),
  productionFunction("splitFrontMatter"),
  "this.findFencedDivEnd = findFencedDivEnd;",
  "this.parseActivityGrid = parseActivityGrid;",
  "this.serializeActivityGrid = serializeActivityGrid;",
  "this.parseActivityIntro = parseActivityIntro;",
  "this.serializeActivitiesBody = serializeActivitiesBody;",
  "this.parseHomePage = parseHomePage;",
  "this.serializeHomePage = serializeHomePage;",
  "this.parseAboutPage = parseAboutPage;",
  "this.serializeAboutPage = serializeAboutPage;",
  "this.parsePublicationsPage = parsePublicationsPage;",
  "this.serializePublicationsPage = serializePublicationsPage;",
  "this.parseStudentsPage = parseStudentsPage;",
  "this.serializeStudentsPage = serializeStudentsPage;",
  "this.serializeSectionHub = serializeSectionHub;",
  "this.previewAssetUrl = previewAssetUrl;",
  "this.readYamlScalar = readYamlScalar;",
  "this.setYamlScalar = setYamlScalar;",
  "this.removeYamlField = removeYamlField;",
  "this.protectLayoutSyntax = protectLayoutSyntax;",
  "this.inlineMarkdownPreview = inlineMarkdownPreview;",
  "this.applyEditorChangesToSource = applyEditorChangesToSource;",
  "this.extractYouTubeId = extractYouTubeId;",
  "this.moveArrayItem = moveArrayItem;",
  "this.normalizePathForStats = normalizePathForStats;",
  "this.viewsFor = viewsFor;",
  "this.splitFrontMatter = splitFrontMatter;"
].join("\n"), sandbox);

function activityGrids(markdown) {
  const body = markdown.replace(/^---\s*\r?\n[\s\S]*?\r?\n---\s*\r?\n/, "");
  const lines = body.split(/\r?\n/);
  const grids = [];
  let year = "";
  for (let index = 0; index < lines.length; index += 1) {
    year = lines[index].match(/^##\s+(\d{4})$/)?.[1] || year;
    if (!/^:{3,}\s*\{[^}]*\.grid\b/.test(lines[index])) continue;
    const end = sandbox.findFencedDivEnd(lines, index);
    assert.ok(end > index, "grid must have a matching closing fence");
    const source = lines.slice(index, end + 1).join("\n");
    const model = sandbox.parseActivityGrid(source, year);
    if (model) grids.push(model);
    index = end;
  }
  return grids;
}

test("activities render as structured cards without exposing Quarto layout", () => {
  const markdown = readFileSync(new URL("../../activities/index.md", import.meta.url), "utf8");
  const grids = activityGrids(markdown);
  assert.equal(grids.length, 2);
  assert.equal(grids[0].year, "2026");
  assert.deepEqual(JSON.parse(JSON.stringify(grids[0].events.slice(0, 2))), [
    {
      date: "November 16",
      venue: "崇越科技股份有限公司",
      topic: "【企業AI內訓】：AI 工作力實作：從工作任務到 AI Use Case（完整任務交辦、模組化提示詞、企業文件處理及 AI 自動化工具開發與驗收，6 小時）",
      handoutUrl: "https://drive.google.com/file/d/1R_uk6BXRSV_BFi4DrhHU1iFZQzHq1C4F/view?usp=drivesdk"
    },
    {
      date: "November 9",
      venue: "崇越科技股份有限公司",
      topic: "【企業AI內訓】：Claude 入門與文件應用——原理、文件案例、操作授權與結果查證（Claude AI 工作力基礎課程，6 小時）",
      handoutUrl: "https://drive.google.com/file/d/1jso7NQ4KCCv-DC8icH0JOCq2KXmCREuK/view?usp=drivesdk"
    }
  ]);
  assert.equal(sandbox.serializeActivityGrid(grids[0]), grids[0].originalSource);

  const body = markdown.replace(/^---\s*\r?\n[\s\S]*?\r?\n---\s*\r?\n/, "");
  const protectedContent = sandbox.protectLayoutSyntax(body);
  assert.equal(protectedContent.activityModels.size, 2);
  assert.equal(protectedContent.editorBody.includes("::: {.grid}"), false);
  assert.equal(protectedContent.editorBody.includes("July 18"), false);
  assert.equal(protectedContent.editorBody.includes("2026"), false);
  assert.equal(protectedContent.editorBody.includes("2025"), false);
  assert.equal(protectedContent.editorBody.includes("HWCMS-LAYOUT"), false);
  assert.equal(protectedContent.editorBody.includes("<!--"), false);
});

test("activity field changes rebuild a valid Quarto grid", () => {
  const markdown = readFileSync(new URL("../../activities/index.md", import.meta.url), "utf8");
  const model = activityGrids(markdown)[0];
  model.events[0].venue = "更新後的單位";
  model.dirty = true;
  const serialized = sandbox.serializeActivityGrid(model);
  const reparsed = sandbox.parseActivityGrid(serialized, model.year);
  assert.ok(reparsed);
  assert.equal(reparsed.events[0].venue, "更新後的單位");
  assert.equal(reparsed.events.length, model.events.length);
});

test("activity slides and handout URLs read, serialize, and reparse cleanly", () => {
  const markdown = readFileSync(new URL("../../activities/index.md", import.meta.url), "utf8");
  const model = activityGrids(markdown)[0];
  model.events[0].slidesUrl = "https://drive.google.com/file/d/demo-slides/view";
  model.events[0].handoutUrl = "https://drive.google.com/file/d/demo-handout/view";
  model.dirty = true;
  const serialized = sandbox.serializeActivityGrid(model);
  assert.ok(serialized.includes("[📊 簡報下載 ↗](https://drive.google.com/file/d/demo-slides/view){target=\"_blank\" .activity-materials-link .activity-slides-link}"));
  assert.ok(serialized.includes("[📄 講義下載 ↗](https://drive.google.com/file/d/demo-handout/view){target=\"_blank\" .activity-materials-link .activity-handout-link}"));

  const reparsed = sandbox.parseActivityGrid(serialized, model.year);
  assert.ok(reparsed);
  assert.equal(reparsed.events[0].slidesUrl, "https://drive.google.com/file/d/demo-slides/view");
  assert.equal(reparsed.events[0].handoutUrl, "https://drive.google.com/file/d/demo-handout/view");
});

test("incomplete new activity remains recoverable as a local draft", () => {
  const markdown = readFileSync(new URL("../../activities/index.md", import.meta.url), "utf8");
  const model = activityGrids(markdown)[0];
  model.events.unshift({ date: "", venue: "", topic: "" });
  model.dirty = true;
  const reparsed = sandbox.parseActivityGrid(sandbox.serializeActivityGrid(model), model.year);
  assert.ok(reparsed);
  assert.deepEqual(JSON.parse(JSON.stringify(reparsed.events[0])), { date: "", venue: "", topic: "" });
});

test("marker-free visual text edits preserve the original Quarto layout", () => {
  const markdown = readFileSync(new URL("../../activities/index.md", import.meta.url), "utf8");
  const body = markdown.replace(/^---\s*\r?\n[\s\S]*?\r?\n---\s*\r?\n/, "");
  const projected = sandbox.protectLayoutSyntax(body).editorBody;
  const originalSentence = "以下為近期的學術與產業演講、工作坊活動紀錄。";
  const updatedSentence = "以下為近期演講、工作坊與教學活動紀錄。";
  const edited = projected.replace(originalSentence, updatedSentence);
  const mapped = sandbox.applyEditorChangesToSource(projected, edited, body);
  assert.ok(mapped);
  assert.equal(mapped.includes(updatedSentence), true);
  assert.equal((mapped.match(/:::/g) || []).length, (body.match(/:::/g) || []).length);
  assert.equal(mapped.replace(updatedSentence, originalSentence), body);
});

test("activity intro field and cards reconstruct the exact Quarto page layout", () => {
  const markdown = readFileSync(new URL("../../activities/index.md", import.meta.url), "utf8");
  const body = markdown.replace(/^---\s*\r?\n[\s\S]*?\r?\n---\s*\r?\n/, "");
  const intro = sandbox.parseActivityIntro(body);
  assert.equal(intro, "以下為近期的學術與產業演講、工作坊活動紀錄。");

  const protectedContent = sandbox.protectLayoutSyntax(body);
  const reconstructed = sandbox.serializeActivitiesBody(intro, protectedContent.activityModels);
  const normalize = (s) => s.replace(/\r\n/g, "\n").trim();
  assert.equal(normalize(reconstructed), normalize(body));
});

test("home page cards, courses, evaluations and highlights parse and reconstruct exact Quarto page layout", () => {
  const markdown = readFileSync(new URL("../../index.md", import.meta.url), "utf8");
  const body = markdown.replace(/^---\s*\r?\n[\s\S]*?\r?\n---\s*\r?\n/, "");
  const model = sandbox.parseHomePage(body);
  assert.equal(model.researchAreas.length, 5);
  assert.equal(model.courses.length, 2);
  assert.equal(model.courses[0].name, "會計資訊系統");
  assert.equal(model.courses[0].time, "115-1 學期 · 週二 09:10-12:00");
  assert.equal(model.evaluations.length, 1);
  assert.equal(model.evaluations[0].course, "會計資訊系統");
  assert.equal(model.honors.length, 2);
  assert.equal(model.highlights.length, 12);
  assert.ok(model.bio.includes("我是張修瑋"));
  assert.equal(model.motto, "Honoring God and benefiting people! (榮神益人！)");

  const reconstructed = sandbox.serializeHomePage(model);
  const normalize = (s) => s.replace(/\r\n/g, "\n").trim();
  assert.equal(normalize(reconstructed), normalize(body));
});

test("home page selective visibility toggles hide sections safely with 100% data recovery", () => {
  const markdown = readFileSync(new URL("../../index.md", import.meta.url), "utf8");
  const body = markdown.replace(/^---\s*\r?\n[\s\S]*?\r?\n---\s*\r?\n/, "");
  const model = sandbox.parseHomePage(body);
  
  const initialShowCourses = model.showCourses;
  const initialShowEvaluations = model.showEvaluations;
  const initialFirstAreaHidden = Boolean(model.researchAreas[0].hidden);

  // Hide courses section and evaluations section
  model.showCourses = false;
  model.showEvaluations = false;
  model.researchAreas[0].hidden = true;

  const hiddenSerialized = sandbox.serializeHomePage(model);
  assert.ok(hiddenSerialized.includes("<!-- HWCMS-HIDDEN:courses"));
  assert.ok(hiddenSerialized.includes("<!-- HWCMS-HIDDEN:evaluations"));
  assert.ok(hiddenSerialized.includes("<!-- HWCMS-HIDDEN-CARD"));

  // Reparse hidden serialized output
  const reparsed = sandbox.parseHomePage(hiddenSerialized);
  assert.equal(reparsed.showCourses, false);
  assert.equal(reparsed.showEvaluations, false);
  assert.equal(reparsed.showResearchAreas, true);
  assert.equal(reparsed.courses.length, 2);
  assert.equal(reparsed.evaluations.length, 1);
  assert.equal(reparsed.researchAreas[0].hidden, true);
  assert.equal(reparsed.researchAreas[1].hidden, false);

  // Restore to initial visibility settings and re-serialize to verify perfect restoration
  reparsed.showCourses = initialShowCourses;
  reparsed.showEvaluations = initialShowEvaluations;
  reparsed.researchAreas[0].hidden = initialFirstAreaHidden;

  const unhiddenSerialized = sandbox.serializeHomePage(reparsed);
  const normalize = (s) => s.replace(/\r\n/g, "\n").trim();
  assert.equal(normalize(unhiddenSerialized), normalize(body));
});

test("about page cards, education, and experience parse and reconstruct exact Quarto page layout", () => {
  const markdown = readFileSync(new URL("../../about/index.md", import.meta.url), "utf8");
  const body = markdown.replace(/^---\s*\r?\n[\s\S]*?\r?\n---\s*\r?\n/, "");
  const model = sandbox.parseAboutPage(body);
  assert.equal(model.education.length, 4);
  assert.equal(model.experience.length, 3);
  assert.equal(model.honors.length, 4);
  assert.equal(model.services.length, 1);

  const reconstructed = sandbox.serializeAboutPage(model);
  const reparsed = sandbox.parseAboutPage(reconstructed);
  assert.deepEqual(reparsed, model);
});

test("publications page cards, working papers, and conferences parse and reconstruct exact Quarto page layout", () => {
  const markdown = readFileSync(new URL("../../publications/index.md", import.meta.url), "utf8");
  const body = markdown.replace(/^---\s*\r?\n[\s\S]*?\r?\n---\s*\r?\n/, "");
  const model = sandbox.parsePublicationsPage(body);
  assert.equal(model.journalPapers.length, 8);
  assert.equal(model.workingPapers.length, 1);
  assert.equal(model.conferences.length, 6);

  const reconstructed = sandbox.serializePublicationsPage(model);
  const normalize = (s) => s.replace(/\r\n/g, "\n").trim();
  assert.equal(normalize(reconstructed), normalize(body));
});

test("section hub pages (knowledge, lab, workshop) reconstruct exact Quarto listing page layout", () => {
  for (const pagePath of ["knowledge/index.md", "lab/index.md", "workshop/index.md"]) {
    const raw = readFileSync(new URL(`../../${pagePath}`, import.meta.url), "utf8");
    const match = raw.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*\r?\n([\s\S]*)$/);
    assert.ok(match);
    const fm = match[1];
    const body = match[2];
    const reconstructed = sandbox.serializeSectionHub(fm, body);
    const normalize = (s) => s.replace(/\r\n/g, "\n").trim();
    assert.equal(normalize(reconstructed), normalize(raw));
  }
});

test("previewAssetUrl resolves relative images to GitHub Raw and honors local pending uploads", () => {
  sandbox.state.currentPath = "knowledge/posts/2026-07-08-agent-computer-interface/index.md";
  const resolved = sandbox.previewAssetUrl("aci-split.png");
  assert.equal(resolved, "https://raw.githubusercontent.com/changhsiuwei/changhsiuwei.github.io/main/knowledge/posts/2026-07-08-agent-computer-interface/aci-split.png");

  sandbox.state.pendingUploads.set("assets/uploads/test.png", { path: "assets/uploads/test.png", dataUrl: "data:image/png;base64,mock" });
  const pendingResolved = sandbox.previewAssetUrl("assets/uploads/test.png");
  assert.equal(pendingResolved, "data:image/png;base64,mock");
  sandbox.state.pendingUploads.clear();
});

test("draft status toggles correctly between hidden draft and public in frontmatter", () => {
  const initialFm = "title: Test Post\ndraft: true";
  assert.equal(sandbox.readYamlScalar(initialFm, "draft"), "true");

  const publishedFm = sandbox.removeYamlField(initialFm, "draft");
  assert.equal(sandbox.readYamlScalar(publishedFm, "draft"), "");

  const hiddenFm = sandbox.setYamlScalar(publishedFm, "draft", "true");
  assert.equal(sandbox.readYamlScalar(hiddenFm, "draft"), "true");
});

test("slides, handout, and youtube URLs read and write cleanly in frontmatter", () => {
  const initialFm = "title: AI 知識站講義\nslides: https://drive.google.com/file/d/123/view\nhandout: https://drive.google.com/file/d/456/view\nyoutube: https://youtu.be/xyz123";
  assert.equal(sandbox.readYamlScalar(initialFm, "slides"), "https://drive.google.com/file/d/123/view");
  assert.equal(sandbox.readYamlScalar(initialFm, "handout"), "https://drive.google.com/file/d/456/view");
  assert.equal(sandbox.readYamlScalar(initialFm, "youtube"), "https://youtu.be/xyz123");

  const updatedFm = sandbox.setYamlScalar(initialFm, "youtube", "https://youtube.com/watch?v=new");
  assert.equal(sandbox.readYamlScalar(updatedFm, "youtube"), "https://youtube.com/watch?v=new");

  const removedFm = sandbox.removeYamlField(updatedFm, "youtube");
  assert.equal(sandbox.readYamlScalar(removedFm, "youtube"), "");
  assert.equal(sandbox.readYamlScalar(removedFm, "handout"), "https://drive.google.com/file/d/456/view");
});

test("extractYouTubeId correctly extracts video ID from various YouTube URL formats", () => {
  assert.equal(sandbox.extractYouTubeId("https://www.youtube.com/watch?v=Q8Fkpi18QXU"), "Q8Fkpi18QXU");
  assert.equal(sandbox.extractYouTubeId("https://youtu.be/DcYLT37ImBY?t=2"), "DcYLT37ImBY");
  assert.equal(sandbox.extractYouTubeId("https://www.youtube.com/embed/nRrt7AczYV4"), "nRrt7AczYV4");
  assert.equal(sandbox.extractYouTubeId("https://www.youtube.com/shorts/abc123XYZ0_"), "abc123XYZ0_");
  assert.equal(sandbox.extractYouTubeId("Q8Fkpi18QXU"), "Q8Fkpi18QXU");
  assert.equal(sandbox.extractYouTubeId("https://example.com/not-youtube"), "");
  assert.equal(sandbox.extractYouTubeId(""), "");
});

test("Google AI Studio configuration supports specified models, thinking level, temperature and Human Editor prompt", () => {
  assert.ok(scriptSource.includes("gemini-3.7-flash"));
  assert.ok(scriptSource.includes("gemini-3.6-flash"));
  assert.ok(scriptSource.includes("gemini-3.5-flash-lite"));
  assert.ok(scriptSource.includes("gemini-3.1-pro-preview"));
  assert.ok(scriptSource.includes("gemma-4-26b-a4b-it"));
  assert.ok(scriptSource.includes("gemma-4-31b-it"));
  assert.ok(scriptSource.includes("thinkingBudget"));
  assert.ok(scriptSource.includes("geminiThinkingLevel"));
  assert.ok(scriptSource.includes("geminiTemperature"));
  assert.ok(scriptSource.includes("Role: 資深人類編輯 (Human Writer & Editor)"));
  assert.ok(scriptSource.includes("The \"Kill List\""));
});

test("students area is configured as a static page with password reset capability and roundtrip serialization", () => {
  assert.ok(scriptSource.includes('path: "students/index.qmd"'));
  assert.ok(scriptSource.includes("btnUpdateStudentPassword"));
  assert.ok(scriptSource.includes("students/password_hash.txt"));
  assert.ok(scriptSource.includes("studentPasswordCard"));

  const markdown = readFileSync(new URL("../../students/index.qmd", import.meta.url), "utf8");
  const body = markdown.replace(/^---\s*\r?\n[\s\S]*?\r?\n---\s*\r?\n/, "");
  assert.ok(body.includes("歡迎來到指導學生專區"));
  assert.ok(body.includes("碩士論文撰寫基本功"));
  assert.ok(body.includes("量化工具的使用介紹"));
  assert.ok(body.includes("近期進度報告排程"));
});

test("inlineMarkdownPreview parses bold tags cleanly without exposing raw asterisks", () => {
  const sample = "**國立臺北大學會計學系 助理教授** | Assistant Professor, Dept. of Accountancy, NTPU";
  const rendered = sandbox.inlineMarkdownPreview(sample);
  assert.equal(rendered.includes("**"), false);
  assert.ok(rendered.includes("<strong>國立臺北大學會計學系 助理教授</strong>"));
});

test("moveArrayItem properly swaps items and handles boundary conditions safely", () => {
  const list = ["Item A", "Item B", "Item C", "Item D"];

  // Moving down: index 0 to 1
  assert.equal(sandbox.moveArrayItem(list, 0, 1), true);
  assert.deepEqual(list, ["Item B", "Item A", "Item C", "Item D"]);

  // Moving up: index 2 to 1
  assert.equal(sandbox.moveArrayItem(list, 2, 1), true);
  assert.deepEqual(list, ["Item B", "Item C", "Item A", "Item D"]);

  // Out-of-bounds or same index
  assert.equal(sandbox.moveArrayItem(list, 0, 0), false);
  assert.equal(sandbox.moveArrayItem(list, -1, 1), false);
  assert.equal(sandbox.moveArrayItem(list, 0, 5), false);
  assert.equal(sandbox.moveArrayItem(null, 0, 1), false);
});

test("activities reordering updates serializes in new order without breaking Quarto layout", () => {
  const markdown = readFileSync(new URL("../../activities/index.md", import.meta.url), "utf8");
  const grids = activityGrids(markdown);
  const model2026 = grids[0];
  const firstEventTopic = model2026.events[0].topic;
  const secondEventTopic = model2026.events[1].topic;

  // Swap first and second events
  assert.equal(sandbox.moveArrayItem(model2026.events, 0, 1), true);
  model2026.dirty = true;
  assert.equal(model2026.events[0].topic, secondEventTopic);
  assert.equal(model2026.events[1].topic, firstEventTopic);

  const modelsMap = new Map([["test-layout", model2026]]);
  const serialized = sandbox.serializeActivitiesBody("前言測試", modelsMap, "\n");
  assert.ok(serialized.includes(secondEventTopic));
  assert.ok(serialized.indexOf(secondEventTopic) < serialized.indexOf(firstEventTopic));
});

test("order YAML scalar can be set and read for custom post sorting", () => {
  const fm = `title: "測試文章"\ndate: "2026-09-07"\ndraft: false`;
  const updated = sandbox.setYamlScalar(fm, "order", 1);
  assert.equal(sandbox.readYamlScalar(updated, "order"), "1");

  const reordered = sandbox.setYamlScalar(updated, "order", 3);
  assert.equal(sandbox.readYamlScalar(reordered, "order"), "3");
});

test("viewsFor and normalizePathForStats resolve page views across varying URL and file path formats", () => {
  sandbox.state.viewStats = {
    total: 100,
    pages: [
      { path: "about/index.md", views: 25 },
      { path: "lab/posts/2026-09-07-post-3565/index.md", views: 42 },
      { path: "students/index.qmd", views: 18 },
      { path: "index.md", views: 15 }
    ]
  };

  // Exact match
  assert.equal(sandbox.viewsFor("about/index.md"), 25);
  // Match with .html
  assert.equal(sandbox.viewsFor("about/index.html"), 25);
  // Match with trailing slash directory
  assert.equal(sandbox.viewsFor("about/"), 25);
  // Post match
  assert.equal(sandbox.viewsFor("lab/posts/2026-09-07-post-3565/index.md"), 42);
  assert.equal(sandbox.viewsFor("/lab/posts/2026-09-07-post-3565/"), 42);
  // Students .qmd match
  assert.equal(sandbox.viewsFor("students/index.qmd"), 18);
  assert.equal(sandbox.viewsFor("students/index.html"), 18);
  // Home page match
  assert.equal(sandbox.viewsFor("index.md"), 15);
  assert.equal(sandbox.viewsFor("/"), 15);
  assert.equal(sandbox.viewsFor("nonexistent/post"), null);
});

test("splitFrontMatter automatically detects and heals duplicated or leaked frontmatter in body", () => {
  const corruptedContent = `description: ""categories: ["AI"]title: "給會計初學者的 AI 工具坊"subtitle: "當 AI 已經會算，我們該教學生什麼？"slides: "https://example.com/slides"handout: "https://example.com/handout"youtube: "https://youtu.be/test"date: "2026-08-28"order: "2"---

這幾個月在許多教學研討與交流場合中，常有老師和助教朋友和我聊到一個很真實的焦慮。`;

  const result = sandbox.splitFrontMatter(corruptedContent);
  assert.equal(result.healed, true);
  assert.equal(sandbox.readYamlScalar(result.frontMatter, "title"), "給會計初學者的 AI 工具坊");
  assert.equal(sandbox.readYamlScalar(result.frontMatter, "order"), "2");
  assert.equal(result.body.startsWith("這幾個月在許多教學研討與交流場合中"), true);
  assert.equal(result.body.includes("description:"), false);
  assert.equal(result.body.includes("title:"), false);

  const doubleFrontMatter = `---
title: "原始標題"
date: "2026-09-08"
---

---
order: "1"
subtitle: "副標題"
---

這裡是內文段落。`;

  const doubleResult = sandbox.splitFrontMatter(doubleFrontMatter);
  assert.equal(doubleResult.healed, true);
  assert.equal(sandbox.readYamlScalar(doubleResult.frontMatter, "title"), "原始標題");
  assert.equal(sandbox.readYamlScalar(doubleResult.frontMatter, "order"), "1");
  assert.equal(sandbox.readYamlScalar(doubleResult.frontMatter, "subtitle"), "副標題");
  assert.equal(doubleResult.body, "這裡是內文段落。");

  // Clean frontmatter should not trigger healed flag
  const cleanContent = `---
title: "乾淨文章"
date: "2026-09-09"
---

乾淨內文。`;
  const cleanResult = sandbox.splitFrontMatter(cleanContent);
  assert.equal(cleanResult.healed, false);
  assert.equal(cleanResult.body, "乾淨內文。");
});


