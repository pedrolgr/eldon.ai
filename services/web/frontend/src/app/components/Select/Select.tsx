import "./Select.css";
import type { ComponentProps } from "react";
import { Icon } from "../Icon/Icon";

interface SelectProps extends ComponentProps<"select"> {
  icon?: ComponentProps<typeof Icon>["name"];
}

export function Select({ icon, ...props }: SelectProps) {
  return (
    <span className="select">
      {icon ? (
        <span className="select-icon">
          <Icon name={icon} />
        </span>
      ) : null}
      <select {...props} />
      <Icon name="chevron" />
    </span>
  );
}
