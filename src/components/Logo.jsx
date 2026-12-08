import { Link } from "react-router-dom";

import logoSrc from "../assets/logo.png";

/*
 * One reusable brand mark. The image is always object-contain; only the box
 * height changes per size. `showSubtitle` is used by the floating navbar.
 */
const sizes = {
    sm: { image: "h-8 w-8", text: "text-lg", subtitle: "text-[9px]" },
    md: { image: "h-9 w-9", text: "text-xl", subtitle: "text-[10px]" },
    lg: { image: "h-10 w-10", text: "text-2xl", subtitle: "text-[11px]" }
};

const Logo = ({
    variant = "dark",
    size = "md",
    showText = true,
    showSubtitle = false,
    to = "/",
    className = "",
    onClick
}) => {
    const dimensions = sizes[size] || sizes.md;
    const isLight = variant === "light";

    return (
        <Link
            to={to}
            onClick={onClick}
            className={`inline-flex min-w-0 items-center gap-2.5 no-underline ${
                isLight ? "text-white" : "text-heading"
            } ${className}`}
        >
            <img
                src={logoSrc}
                alt="EventSphere logo"
                width="40"
                height="40"
                className={`${dimensions.image} shrink-0 object-contain`}
            />
            {showText && (
                <span className="min-w-0">
                    <span
                        className={`${dimensions.text} block whitespace-nowrap font-extrabold leading-none tracking-tight`}
                    >
                        <span className={isLight ? "text-white" : "text-heading"}>Event</span>
                        <span
                            className={
                                isLight
                                    ? "gradient-text-light"
                                    : "text-gradient"
                            }
                        >
                            Sphere
                        </span>
                    </span>
                    {showSubtitle && (
                        <span
                            className={`${dimensions.subtitle} mt-1 block font-medium uppercase tracking-[0.18em] ${
                                isLight ? "text-white/65" : "text-muted"
                            } max-[639px]:hidden`}
                        >
                            Management System
                        </span>
                    )}
                </span>
            )}
        </Link>
    );
};

export default Logo;
