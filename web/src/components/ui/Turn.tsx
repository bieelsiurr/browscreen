import { ViewTransition, type ReactNode } from "react";

/** Raíz de cada página. Al navegar, la anterior se desvanece y la nueva entra. El movimiento está en globals.css. */
export const Turn = ({ children }: { children: ReactNode }) => <ViewTransition enter="pagina" exit="pagina" default="none">{children}</ViewTransition>;
