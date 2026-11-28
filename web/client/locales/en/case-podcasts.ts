import { mysteryFiles } from "./mystery-files.js";
import { rubyEpisode, type Script } from "./night-content.js";
import type { NightSource } from "../../night-store.js";

type CaseReading = {
  title: string;
  evidenceTitle: string;
  sources: NightSource[];
  timeline: string[];
  evidence: string[];
};

function readCase(reading: CaseReading, focus: string): Script {
  const evidence = focus === "sources";
  return {
    title: evidence ? reading.evidenceTitle : reading.title,
    text: (evidence ? reading.evidence : reading.timeline).join("\n\n"),
    label: "REAL CASE", art: "archive", origin: "Private episode · historical records",
    sources: reading.sources,
  };
}

const dahmer: CaseReading = {
  title: "Jeffrey Dahmer and the Milwaukee investigation",
  evidenceTitle: "Jeffrey Dahmer and the public record",
  sources: [
    {title: "FBI · The Milwaukee investigation, 2014 retrospective", url: "https://www.fbi.gov/news/stories/serial-killers-part-7-jeffrey-dahmer",
      boardNote:{subject:"The laboratory investigation", detail:"The FBI looks back at how Milwaukee police and the federal laboratory investigated the case."}},
    {title: "Wisconsin Court of Appeals · WTMJ, Inc. v. Sullivan", url: "https://www.wicourts.gov/ca/opinion/DisplayDocument.html?content=html&seqNo=10213",
      boardNote:{subject:"The prison records request", detail:"This appeals decision follows WTMJ’s request for prison records after Dahmer’s death."}},
  ],
  timeline: [
    "On the night of July twenty-second, nineteen ninety-one, Milwaukee police officers encountered a man on the street. He told them that he had been threatened. They investigated, and Jeffrey Dahmer was arrested that night.",
    "Milwaukee police led the investigation. Identifying the people who had died became an urgent part of their work. The FBI offered the help of its laboratory. Investigators also contacted other jurisdictions to check whether missing pieces of local cases might connect.",
    "In nineteen ninety-two, Wisconsin prosecutors brought charges concerning fifteen deaths. Dahmer received a life sentence in Wisconsin. A separate proceeding followed in Ohio, where he was convicted of another murder.",
    "A later court opinion records that Dahmer and another prisoner, Jesse Anderson, were killed on November twenty-eighth, nineteen ninety-four. Two days later a broadcaster asked for prison records. That request left a paper trail of its own. In the episode notes you can read the court’s account of the request alongside the FBI’s history of the investigation.",
  ],
  evidence: [
    "Two official accounts carry Jeffrey Dahmer’s name. Open the FBI account and you find an investigation. Open the Wisconsin appeals decision and you find a broadcaster asking to see public records. The date and the author matter when you read either one.",
    "The Bureau looks back on the night of the arrest in Milwaukee in July nineteen ninety-one. Its account describes the local police response and the work sent to federal laboratories. Investigators checked possible connections outside Wisconsin. A place appearing in that inquiry tells us where investigators looked. It cannot establish that another crime took place there.",
    "After Dahmer died in prison, the broadcaster WTMJ requested prison files. The corrections department initially withheld records. A release in stages followed. What the appeals judges had to decide concerned the broadcaster’s legal fees.",
    "That distinction is easy to lose in a search result. A court decision with Dahmer’s name in it can tell us a great deal about access to documents, even though the judges in that case were never asked to decide his guilt. Both documents are linked in the notes.",
  ],
};

const cooper: CaseReading = {
  title: "D.B. Cooper and the name on the ticket",
  evidenceTitle: "D.B. Cooper and the surviving evidence",
  sources: [
    {title: "FBI History · The Flight 305 investigation", url: "https://www.fbi.gov/history/cases-and-criminals/db-cooper-hijacking",
      boardNote:{subject:"The recovered banknotes", detail:"The FBI’s case history follows Flight 305, the recovered banknotes and the unresolved identity of the passenger."}},
    {title: "FBI Artifact Collection · The passenger ticket", url: "https://www.fbi.gov/history/artifacts/d-b-cooper-plane-ticket",
      boardNote:{subject:"The name on the ticket", detail:"The FBI’s artifact entry identifies the ticket issued in the name Dan Cooper."}},
  ],
  timeline: [
    "The name on the airline ticket was Dan Cooper. It was November twenty-fourth, nineteen seventy-one, and Northwest Orient flight three hundred five was headed from Portland to Seattle. The ticket survives. The identity of its buyer is the part of the story the public record leaves open.",
    "During the flight a passenger made a threat. In Seattle the other passengers were released. The aircraft departed again with crew members still aboard. They brought it down safely. The man who had called himself Cooper disappeared.",
    "In nineteen eighty, part of the ransom money turned up. Serial numbers connected the bills to the hijacking. It was possible to identify the money with a degree of certainty that investigators never achieved for the man who had carried it.",
    "In July twenty sixteen the FBI announced that it was directing investigative resources elsewhere. Its public history and its entry for the airline ticket give this case two endings of different kinds. The investigation wound down. The identity on the ticket is still an open question in those records.",
  ],
  evidence: [
    "What can one airline ticket tell us? In the FBI’s collection there is a ticket bought in Portland in November nineteen seventy-one. It records the name Dan Cooper. The initials D. B., familiar from later accounts, are different from the name the passenger gave.",
    "Another piece of evidence surfaced years later. In nineteen eighty, some of the ransom money was found. Investigators could compare its serial numbers with the numbers recorded in the case. That tied the bills to a particular flight. It left unanswered how the money reached the place where it was found.",
    "The FBI’s account describes interviews with hundreds of people. Its twenty sixteen update says resources would be used for other priorities. The two records in the notes take us as far as the ticket and the identified bills. Neither supplies a verified identity for Cooper.",
  ],
};

interface CatalogCase {
  id: string;
  topics: string[];
  aliases: string[];
  note: string;
  photoQuery?:string;
  description: string;
  brief: string;
  read(focus: string): Script;
}

export const catalogCases: CatalogCase[] = [
  {id: "ruby", topics: ["Museum theft", "Art & heritage", "True crime"],
    aliases: ["Terry Jon Martin", "Терри Джон Мартин Мартина", "Wizard of Oz", "DOJ"],
    description: "A stolen pair of movie shoes turns up thirteen years later. The Smithsonian’s comparison and a federal sentencing record answer different parts of the mystery.",
    brief: "In 2005, a pair of ruby slippers was taken from a Minnesota museum. Investigators recovered the shoes in 2018, and Smithsonian conservators helped identify them. In January 2024, Terry Jon Martin was sentenced to time served and a year of supervised release. The FBI reported in March that the shoes had been returned to their owner.",
    note: "Historical episode using FBI and DOJ records through March 2024.", read: rubyEpisode},
  {id: "jeffrey-dahmer", topics: ["Milwaukee", "True crime"],
    aliases: ["Jeffrey Lionel Dahmer", "Jeffery Dahmer", "Джеффри Дамер Дамера Дамере Даммер Даммера Даммере"],
    description: "How did a Milwaukee investigation lead to two very different sets of public records? Follow the police response in 1991, then a broadcaster’s fight to see prison files three years later.",
    brief: "Milwaukee police arrested Jeffrey Dahmer in July 1991. Federal investigators helped identify victims. In 1992, Dahmer received a life sentence in Wisconsin. He was later convicted of another murder in Ohio. A Wisconsin appeals decision traces a different question: how a broadcaster sought prison records after his death in 1994.",
    note: "Discusses murder and loss of life without graphic descriptions.", read: focus => readCase(dahmer, focus)},
  {id: "db-cooper", topics: ["Unsolved cases", "Aviation", "True crime"],
    aliases: ["DB Cooper", "Dan Cooper", "Д Б Купер Купера Купере Дэн Ди Би"],
    description: "A ticket carries one name. Recovered banknotes carry serial numbers. Two surviving clues show how much of the Cooper mystery can be documented.",
    brief: "A passenger using the name Dan Cooper boarded a flight from Portland in 1971. The other passengers were released in Seattle. The crew landed safely after Cooper disappeared. In 1980 investigators identified some of the ransom money by its serial numbers. The ticket and the money are documented. The records do not establish Cooper’s identity.",
    note: "A historical case with an unresolved identity.", read: focus => readCase(cooper, focus)},
  ...mysteryFiles.map(m=>({id:m.id,topics:["UFO & UAP","Mysteries",m.place],aliases:["НЛО","UFO","UAP","мистика",...m.terms],note:m.status,description:m.brief,brief:m.brief,photoQuery:m.photoQuery,
    read:(focus:string):Script=>({title:m.title,text:(focus==="sources"?[m.brief,...m.answers.slice(1)]:m.answers).join("\n\n"),label:"REAL CASE",origin:"Private episode · "+m.status,art:"archive",sources:m.sources})})),
];

const prompts: Record<string,{timeline:string[];sources:string[];brief:string}> = {
  "jeffrey-dahmer":{
    timeline:["Where does the Milwaukee case begin, before the cameras and the courtroom?","Once the arrest was made, who did the work of identifying people?","Where did the criminal cases end up?","Then why does a broadcaster turn up in the court records?"],
    sources:["Two files on the same person. Would I be reading the same story twice?","Let’s start with Milwaukee. How far does the FBI account actually take us?","So what brought a broadcaster into court?","If I open just one document tonight, what should I look for first?"],
    brief:"I’ve seen Jeffrey Dahmer’s name in two very different court stories. How do they fit together?"},
  "db-cooper":{
    timeline:["The ticket survived. What name is actually printed on it?","What happened to the people on that flight?","Then years later a piece of the story turned up. What was it?","Did that discovery ever give investigators a name?"],
    sources:["I keep hearing two different names for Cooper. What does the ticket say?","If we can trace the ticket, can we also trace the money?","How far did investigators get with those two clues?"],
    brief:"Can a ticket and a bundle of bills really tell us who Cooper was?"},
  "ruby":{
    timeline:["How do a pair of movie shoes end up in a federal case?","Thirteen years later, how did anyone know they had the right shoes?","And when did a court finally deal with the theft?","Where did the slippers go after that?"],
    sources:["There’s more than one pair of ruby slippers. How can anyone tell them apart?","What did the comparison at the Smithsonian establish?","And which record tells us what happened to the person responsible?","Once the court was done, who had the shoes?"],
    brief:"Were finding the stolen ruby slippers and solving the theft the same moment?"},
};
export function caseConversation(id:string, copy:string, focus:string, brief:boolean) {
  if(id==="jeffrey-dahmer" && !brief && focus!=="sources"){
    const exchange=[
      "Take me back to Milwaukee for a moment. Before there was a trial, who first got the police involved?",
      "A man on the street. It was the night of July twenty-second, nineteen ninety-one. He told officers that someone had threatened him. Milwaukee police investigated, and that night they arrested Jeffrey Dahmer.",
      "Milwaukee police. So why am I looking at an FBI file?",
      "Because the local investigators asked for help identifying people who had died. The Bureau had a laboratory and an identification division. It could also follow up with investigators in other places.",
      "That could be easy to misread. If a city turns up in a file, does that mean investigators found another victim there?",
      "No. It tells you where they checked. For a court outcome, we can be more precise. In nineteen ninety-two, the Wisconsin case ended with a life sentence. In Ohio, Dahmer was convicted of another murder.",
      "There’s one document in our notes that caught me off guard. The name at the top is a broadcaster, WTMJ. What’s a television station doing in this story?",
      "Asking to see prison records. Dahmer and another prisoner, Jesse Anderson, died in November nineteen ninety-four. Two days later WTMJ asked for the files. A dispute over access and legal fees eventually reached the Wisconsin Court of Appeals.",
      "So if I open that opinion expecting to read the murder trial, I’m in the wrong courtroom.",
      "Exactly. The FBI account takes you back to the investigation. The court opinion tells you what happened when people tried to see the records afterwards. Those are the two documents we’ve left with this episode.",
    ];
    return exchange.map((text,i)=>({role:i%2?"partner" as const:"host" as const,text}));
  }
  const mystery=mysteryFiles.find(m=>m.id===id);
  const questions=mystery ? {timeline:mystery.questions,sources:["What does the source actually establish?",...mystery.questions.slice(1)],brief:mystery.questions[0]} : prompts[id];
  const answers=copy.split(/\n\n+/).filter(Boolean);
  const leads=brief?[questions?.brief]:questions?.[focus==="sources"?"sources":"timeline"] || [];
  return answers.flatMap((text,i)=>{
    const question=leads[i] || (!i?"Where does this case begin?":i===answers.length-1?"What is still uncertain in this record?":"");
    return [...(question?[{role:"host" as const,text:question}]:[]),{role:"partner" as const,text}];
  });
}
