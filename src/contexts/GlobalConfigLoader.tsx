import { useContext, useEffect } from "react";
import { GlobalConfigAcf } from "@/services/types/globalAcf";
import { GlobalConfigAcfSchema } from "@/services/globalConfig/GlobalConfigZodSchema";
import { GlobalConfigApi } from "@/services/globalConfig/GlobalConfigApi";
import { GlobalContext } from "./globalContext";

import useSWR from "swr";

const fetchGlobalConfig = async (): Promise<GlobalConfigAcf> => {
  let data: GlobalConfigAcf;
  try {
    data = await new GlobalConfigApi().getGlobalConfig();
  } catch (error) {
    const cached = localStorage.getItem("globalConfig");
    if (cached) {
      try {
        const fallback = GlobalConfigAcfSchema.parse(JSON.parse(cached));
        fallback.acf.show_ai_assistant = false;
        return fallback;
      } catch {
        localStorage.removeItem("globalConfig");
      }
    }
    throw error;
  }
  localStorage.setItem("globalConfig", JSON.stringify(data));
  return data;
};

export const GlobalConfigLoader = () => {
  const { setGlobalConfig } = useContext(GlobalContext);
  const { data } = useSWR("globalConfig", fetchGlobalConfig, {
    revalidateOnFocus: false,
    dedupingInterval: 1000 * 60 * 60 * 6, // 6 horas
  });

  useEffect(() => {
    if (data) {
      setGlobalConfig(data);
    }
  }, [data, setGlobalConfig]);

  return null; // esse componente não renderiza nada visível
};
