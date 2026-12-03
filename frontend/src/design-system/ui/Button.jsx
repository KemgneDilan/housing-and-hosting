import { Link } from "react-router-dom";
import { cn } from "@shared/format.js";
import { Icon } from "./Icon";

const VARIANTS = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  accent: "bg-accent text-on-accent hover:brightness-95",
  outline:
    "border border-primary text-primary hover:bg-primary hover:text-on-primary",
  ghost: "text-ink hover:bg-surface-alt",
  light: "bg-white/95 text-ink hover:bg-white",
};

const SIZES = {
  sm: "min-h-10 px-3.5 text-sm gap-1.5",
  md: "h-11 px-5 text-sm gap-2",
  lg: "h-13 px-7 text-base gap-2",
};

/**
 * Bouton unique du design system. Rend un <Link> si `href` est fourni.
 * Couleurs et arrondis viennent du thème courant (bg-primary, rounded-control).
 */
export function Button(props) {
  const {
    variant = "primary",
    size = "md",
    icon,
    iconRight,
    loading,
    block,
    className,
    children,
  } = props;
  const classes = cn(
    "inline-flex items-center justify-center rounded-control font-medium whitespace-nowrap transition-colors duration-150",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-55 disabled:pointer-events-none",
    VARIANTS[variant],
    SIZES[size],
    block && "w-full",
    className,
  );
  const content = (
    <>
      {loading ? (
        <Icon name="loader" className="animate-spin" />
      ) : (
        icon && <Icon name={icon} />
      )}
      {children}
      {iconRight && <Icon name={iconRight} />}
    </>
  );

  if (props.href !== undefined) {
    return (
      <Link to={props.href} target={props.target} className={classes}>
        {content}
      </Link>
    );
  }
  const {
    variant: _v,
    size: _s,
    icon: _i,
    iconRight: _ir,
    loading: _l,
    block: _b,
    className: _c,
    children: _ch,
    href: _h,
    ...rest
  } = props;
  return (
    <button
      type="button"
      {...rest}
      disabled={rest.disabled || loading}
      className={classes}
    >
      {content}
    </button>
  );
}
