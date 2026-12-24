import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

/** A page with its name along the top, and the way back. */
export function Page({ title, icon, back = "Back to the title", onBack, children, more, aside }: {
  title: string;
  icon?: IconName;
  back?: string;
  onBack(): void;
  children: ReactNode;
  /** A button to somewhere else, before the aside. */
  more?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="page">
      <header>
        <button className="ghost back" onClick={onBack} aria-label={back}><Icon name="back" /></button>
        <h2>{icon && <Icon name={icon} />}{title}</h2>
        {more}
        {aside}
      </header>
      <div className="page-body">{children}</div>
    </div>
  );
}
