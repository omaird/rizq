import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, FileWarning } from "lucide-react";
import { LEGAL_CONTACT_PLACEHOLDER } from "./legal-contact";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.1 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] as const },
  },
};

export interface LegalSection {
  heading: string;
  body: ReactNode;
}

interface LegalPageLayoutProps {
  title: string;
  intro: string;
  lastUpdated: string;
  sections: LegalSection[];
}

export function LegalPageLayout({ title, intro, lastUpdated, sections }: LegalPageLayoutProps) {
  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="fixed inset-0 islamic-pattern opacity-40 pointer-events-none" />

      <motion.main
        className="relative z-10 mx-auto w-full max-w-2xl px-6 py-8 md:py-12"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div variants={itemVariants}>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to home
          </Link>
        </motion.div>

        <motion.div
          variants={itemVariants}
          role="note"
          data-testid="legal-draft-notice"
          className="mt-6 flex items-start gap-3 rounded-islamic border border-primary/30 bg-primary/10 p-4 text-sm text-foreground"
        >
          <FileWarning className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
          <p>
            <strong className="font-semibold">Draft, pending owner review.</strong>{" "}
            This text is not final and is not legal advice.
          </p>
        </motion.div>

        <motion.header variants={itemVariants} className="mt-8 space-y-3">
          <h1 className="font-display text-4xl font-bold text-foreground md:text-5xl">{title}</h1>
          <p className="text-sm text-muted-foreground">Last updated: {lastUpdated}</p>
          <p className="text-lg leading-relaxed text-muted-foreground">{intro}</p>
        </motion.header>

        <div className="mt-10 space-y-8">
          {sections.map((section) => (
            <motion.section key={section.heading} variants={itemVariants} className="space-y-3">
              <h2 className="font-display text-2xl font-semibold text-foreground">
                {section.heading}
              </h2>
              <div className="space-y-3 text-base leading-relaxed text-foreground/90 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
                {section.body}
              </div>
            </motion.section>
          ))}

          <motion.section variants={itemVariants} className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-foreground">Contact</h2>
            <p className="text-base leading-relaxed text-foreground/90">
              Questions or requests: <span className="font-mono text-sm">{LEGAL_CONTACT_PLACEHOLDER}</span>
            </p>
          </motion.section>
        </div>

        <motion.footer
          variants={itemVariants}
          className="mt-12 flex gap-6 border-t border-border/40 pt-6 text-sm text-muted-foreground"
        >
          <Link to="/privacy" className="transition-colors hover:text-foreground">
            Privacy
          </Link>
          <Link to="/terms" className="transition-colors hover:text-foreground">
            Terms
          </Link>
        </motion.footer>
      </motion.main>
    </div>
  );
}
