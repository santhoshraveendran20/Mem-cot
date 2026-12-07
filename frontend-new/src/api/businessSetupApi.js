// Business setup API calls: rules stored as versioned decision trees (Version 7 design).
import { client } from "./api";

// { sources, file_fields, operators, cot_values, cot_classes, outcome_colors, outcome_kinds }
export const getCatalog = () => client.get("/business-setup/catalog").then((r) => r.data);

// [{ version_id, version_no, status, note, created_by, published_by, published_at, trees: ["match", "cot"] }]
export const listVersions = () => client.get("/business-setup/versions").then((r) => r.data);

// version: "active" | "draft" | a version number
// Returns { version, tree: { root, outcomes, nodes }, summary: { errors, warnings }, issues: [{ severity, node, branch, message }] }
export const getTree = (treeType, version) =>
  client.get(`/business-setup/trees/${treeType}`, { params: { version } }).then((r) => r.data);

// { reason, approval, map: [{ src, from, to }] }
export const getCotSettings = (version) =>
  client.get("/business-setup/cot-settings", { params: { version } }).then((r) => r.data);

export const createDraft = (note) => client.post("/business-setup/draft", { note: note || null }).then((r) => r.data);

export const discardDraft = () => client.delete("/business-setup/draft").then((r) => r.data);

// tree: { name, root, outcomes: [{ id, name, color, kind, desc }], nodes: { [id]: node } }
export const saveTree = (treeType, tree) =>
  client.put(`/business-setup/draft/trees/${treeType}`, tree).then((r) => r.data);

export const saveCotSettings = (settings) =>
  client.put("/business-setup/draft/cot-settings", settings).then((r) => r.data);

// { ready_to_publish, trees: [{ tree_type, summary, issues }] }
export const validateDraft = () => client.post("/business-setup/draft/validate").then((r) => r.data);

export const publishDraft = (note) => client.post("/business-setup/publish", { note: note || null }).then((r) => r.data);
