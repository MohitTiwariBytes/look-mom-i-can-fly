import React from "react";
import "./page.css";
import Chapter1Name from "@/Chapters/Chapter1/ChapterName/ChapterName";
import SecondSection from "@/Chapters/Chapter1/ChapterSections/SecondSection/SecondSection";
import ThirdSection from "@/Chapters/Chapter1/ChapterSections/ThridSection/ThirdSection";

export default function Chapter1() {
  return (
    <div className="main-chapter-1">
      <Chapter1Name></Chapter1Name>
      <SecondSection></SecondSection>
      <ThirdSection></ThirdSection>
    </div>
  );
}
