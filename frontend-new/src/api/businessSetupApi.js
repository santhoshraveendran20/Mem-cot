import { client } from "./api";

export const getCatalog = () => client.get("/business-setup/catalog").then((r) => r.data);

export const listVersions = () => client.get("/business-setup/versions").then((r) => r.data);

export const getTree = (treeType, version) =>
  client.get(`/business-setup/trees/${treeType}`, { params: { version } }).then((r) => r.data);

export const getCotSettings = (version) =>
  client.get("/business-setup/cot-settings", { params: { version } }).then((r) => r.data);

export const createDraft = (note) => client.post("/business-setup/draft", { note: note || null }).then((r) => r.data);

export const discardDraft = () => client.delete("/business-setup/draft").then((r) => r.data);

export const saveTree = (treeType, tree) =>
  client.put(`/business-setup/draft/trees/${treeType}`, tree).then((r) => r.data);

export const saveCotSettings = (settings) =>
  client.put("/business-setup/draft/cot-settings", settings).then((r) => r.data);

export const validateDraft = () => client.post("/business-setup/draft/validate").then((r) => r.data);

export const publishDraft = (note) => client.post("/business-setup/publish", { note: note || null }).then((r) => r.data);
