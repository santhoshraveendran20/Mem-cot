// Ad hoc validation API calls: upload a roster, map its columns, run the published rules, read the results.
import { client } from "./api";

// [{ key, label, requirement: "required" | "id" | "optional", cleanup }]
export const getFields = () => client.get("/validation/fields").then((r) => r.data);

// Same shape as the Business setup catalog; used to describe conditions in the results.
export const getCatalog = () => client.get("/validation/catalog").then((r) => r.data);

// { run, fields, sample, mapping_problems }
export const uploadRoster = (file, gpo) => {
  const form = new FormData();
  form.append("file", file);
  if (gpo) form.append("gpo", gpo);
  return client.post("/validation/runs", form).then((r) => r.data);
};

// params: { page, size, q, status, gpo, date_from, date_to }
// { total, all, page, size, gpos, runs: [run + done_rows, auto_rows, review_rows, state] }
export const listRuns = (params) => client.get("/validation/runs", { params }).then((r) => r.data);

// { run, version, sample, counts: { rows, match, cot, needs_review, auto } }
export const getRun = (runId) => client.get(`/validation/runs/${runId}`).then((r) => r.data);

// mapping: { fieldKey: "Column in the file" }. Returns { run, skipped: [{ row_no, reason, name }] }
export const saveMapping = (runId, mapping) => client.put(`/validation/runs/${runId}/mapping`, { mapping }).then((r) => r.data);

export const startRun = (runId) => client.post(`/validation/runs/${runId}/start`).then((r) => r.data);

// Checks the same file again with the rules published now. Returns the new run.
export const rerun = (runId) => client.post(`/validation/runs/${runId}/rerun`).then((r) => r.data);

// params: { page, size, match, cot, status, review, q }
export const listRows = (runId, params) => client.get(`/validation/runs/${runId}/rows`, { params }).then((r) => r.data);

// One row with raw values, record after changes and the full trace.
export const getRow = (runId, rowNo) => client.get(`/validation/runs/${runId}/rows/${rowNo}`).then((r) => r.data);

// Downloads the records that match params (same filters as listRows). format: "xlsx" | "csv". Returns the file name.
export const exportRows = async (runId, format, params) => {
  try {
    const r = await client.get(`/validation/runs/${runId}/export`, { params: { ...params, format }, responseType: "blob" });
    const name = `batch_${runId}_data.${format}`;
    const url = URL.createObjectURL(r.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return name;
  } catch (err) {
    const data = err?.response?.data;
    if (data instanceof Blob) {
      try {
        err.response.data = JSON.parse(await data.text());
      } catch {
        err.response.data = {};
      }
    }
    throw err;
  }
};
