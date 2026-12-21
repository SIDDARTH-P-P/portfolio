import { Nav } from "@/components/Nav";
import { Hero } from "@/components/Hero";
import { About } from "@/components/About";
import { Education } from "@/components/Education";
import { Projects } from "@/components/Projects";
import { TechStack } from "@/components/TechStack";
import { Stats } from "@/components/Stats";
import { Contact } from "@/components/Contact";
import { Footer } from "@/components/Footer";
import { CursorGlow } from "@/components/CursorGlow";
import { RopeMan } from "@/components/RopeMan";

export default function Home() {
  return (
    <>
      <CursorGlow />
      <RopeMan />
      <Nav />
      <main>
        <Hero />
        <About />
        <Education />
        <Projects />
        <TechStack />
        <Stats />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
