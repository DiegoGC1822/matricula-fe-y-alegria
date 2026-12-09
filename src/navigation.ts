import { useEffect, useState } from "react";
import type { Role } from "./types";

export const routes = [
  ["inicio", "Inicio"],
  ["registro-familiar", "Matrícula familiar"],
  ["alumnos", "Alumnos y matrículas"],
  ["vacantes", "Vacantes"],
  ["rifa", "Rifa familiar"],
  ["reportes", "Reportes"],
  ["configuracion", "Configuración"],
] as const;

export type Screen = (typeof routes)[number][0];

export const canAccessScreen = (screen: Screen, role: Role) => screen !== "configuracion" || role === "admin";

export const href = (screen: Screen, id?: string) =>
  "#/" + screen + (id ? "/" + encodeURIComponent(id) : "");
export function navigate(screen: Screen, id?: string) {
  location.hash = href(screen, id);
}

function readRoute() {
  const [, key, encoded] = location.hash.split("/");
  const normalizedKey = key === "consulta-familiar" ? "registro-familiar" : key;
  const screen = routes.find(([id]) => id === normalizedKey)?.[0] ?? "inicio";
  let id: string | undefined;
  try {
    id = encoded ? decodeURIComponent(encoded) : undefined;
  } catch {
    id = undefined;
  }
  return { screen, id };
}

export function useRoute() {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const update = () => setRoute(readRoute());
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  return route;
}
