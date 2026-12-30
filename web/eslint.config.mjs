import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";

const config = [...next, ...ts, { ignores: [".next/**", ".next-pruebas/**", "next-env.d.ts", "pruebas/salida/**"] }];
export default config;
