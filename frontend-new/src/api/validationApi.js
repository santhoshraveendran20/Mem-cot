import { client } from "./api";

export const getFields = () => client.get("/validation/fields").then((r) => r.data);

export const getCatalog = () => client.get("/validation/catalog").then((r) => r.data);

export const uploadRoster = (file, gpo) => {
  const form = new FormData();
  form.append("file", file);
  if (gpo) form.append("gpo", gpo);
  return client.post("/validation/runs", form).then((r) => r.data);
};

export const listRuns = (params) => client.get("/validation/runs", { params }).then((r) => r.data);

export const getRun = (runId) => client.get(`/validation/runs/${runId}`).then((r) => r.data);

export const saveMapping = (runId, mapping) => client.put(`/validation/runs/${runId}/mapping`, { mapping }).then((r) => r.data);

export const startRun = (runId) => client.post(`/validation/runs/${runId}/start`).then((r) => r.data);

export const rerun = (runId) => client.post(`/validation/runs/${runId}/rerun`).then((r) => r.data);

export const listRows = (runId, params) => client.get(`/validation/runs/${runId}/rows`, { params }).then((r) => r.data);

export const getRow = (runId, rowNo) => client.get(`/validation/runs/${runId}/rows/${rowNo}`).then((r) => r.data);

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
