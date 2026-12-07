import { useQuery } from "@tanstack/react-query";
import { getCatalog, getCotSettings, getTree, listVersions } from "../../../api/businessSetupApi";

export const useCatalog = () => {
  return useQuery({
    queryKey: ["business-setup", "catalog"],
    queryFn: getCatalog,
    staleTime: 5 * 60 * 1000,
  });
};

export const useVersions = () => {
  return useQuery({
    queryKey: ["business-setup", "versions"],
    queryFn: listVersions,
    staleTime: 0,
  });
};

export const useTree = (treeType, version, enabled = true) => {
  return useQuery({
    queryKey: ["business-setup", "tree", treeType, version],
    queryFn: () => getTree(treeType, version),
    enabled: enabled && !!version,
    staleTime: 0,
    retry: false,
  });
};

export const useCotSettings = (version, enabled = true) => {
  return useQuery({
    queryKey: ["business-setup", "cot-settings", version],
    queryFn: () => getCotSettings(version),
    enabled: enabled && !!version,
    staleTime: 0,
    retry: false,
  });
};
