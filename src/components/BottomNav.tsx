import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Home, BookOpen, Sparkles, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { DawnBackdrop } from "@/components/glass";

const navItems = [
  { path: "/", icon: Home, label: "Home" },
  { path: "/library", icon: BookOpen, label: "Library" },
  { path: "/adkhar", icon: Sparkles, label: "Adkhar" },
  { path: "/settings", icon: Settings, label: "Settings" },
];

export function BottomNav() {
  const location = useLocation();

  return (
    <>
    {/* Dawn light behind every page that shows the nav. The page keeps its own
        star pattern, so the backdrop draws light only. */}
    <DawnBackdrop pattern={false} />

    <nav
      className="fixed bottom-0 left-0 right-0 z-50 px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pointer-events-none"
      aria-label="Main navigation"
    >
      {/* Floating sand-glass bar. Text on it is foreground or accent only. */}
      <div className="relative mx-auto max-w-md rounded-[28px] glass-sand pointer-events-auto">
        {/* Subtle pattern */}
        <div className="absolute inset-0 rounded-[28px] islamic-pattern-dense opacity-20 pointer-events-none" />

        <div className="relative flex h-[70px] items-center justify-around px-4">
          {navItems.map((item) => {
            const isActive =
              location.pathname === item.path ||
              (item.path !== "/" && location.pathname.startsWith(item.path));

            return (
              <Link
                key={item.path}
                to={item.path}
                aria-label={item.label}
                aria-current={isActive ? "page" : undefined}
                className="relative flex flex-col items-center gap-1 px-4 py-2"
              >
                <motion.div
                  className={cn(
                    "relative flex flex-col items-center gap-1 transition-colors",
                    isActive ? "text-glass-ink" : "text-foreground/80 hover:text-foreground"
                  )}
                  whileTap={{ scale: 0.9 }}
                >
                  {/* Icon container */}
                  <motion.div
                    className="relative"
                    animate={isActive ? { y: -2 } : { y: 0 }}
                    transition={{ type: "spring", stiffness: 400, damping: 20 }}
                  >
                    <item.icon
                      className={cn(
                        "h-6 w-6 transition-all duration-200",
                        isActive && "drop-shadow-sm"
                      )}
                      strokeWidth={isActive ? 2.5 : 2}
                    />

                    {/* Active glow */}
                    {isActive && (
                      <motion.div
                        className="absolute inset-0 -z-10 rounded-full bg-primary/30 blur-md"
                        initial={{ opacity: 0, scale: 0.5 }}
                        animate={{ opacity: 1, scale: 1.5 }}
                        transition={{ duration: 0.3 }}
                      />
                    )}
                  </motion.div>

                  {/* Label */}
                  <span
                    className={cn(
                      "text-[10px] tracking-wide transition-colors",
                      isActive ? "font-bold text-glass-ink" : "font-semibold"
                    )}
                  >
                    {item.label}
                  </span>

                  {/* Active indicator dot */}
                  {isActive && (
                    <motion.div
                      className="absolute -bottom-1 left-1/2 h-1 w-1 rounded-full bg-glass-ink shadow-glow-primary"
                      initial={{ scale: 0, x: "-50%" }}
                      animate={{ scale: 1, x: "-50%" }}
                      transition={{ type: "spring", stiffness: 400, damping: 15 }}
                    />
                  )}
                </motion.div>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
    </>
  );
}
