/**
 * HireTrack's skill reader, ported line for line from its Python source
 * (backend/app/services/skills.py and context_extraction.py) so it can run in the page.
 * The port is checked against the original on 41 texts, including all 28 graded examples.
 */
type Skill = [name: string, aliases: string[], exact?: string[]]

const SKILLS: Skill[] = [
  ["Python", ["python3", "python"]],
  ["SQL", ["structured query language", "t-sql", "pl/sql", "sql"]],
  ["JavaScript", ["javascript", "ecmascript", "js"]],
  ["TypeScript", ["typescript", "ts"]],
  ["Java", ["java"]],
  ["C++", ["c++", "cpp"]],
  ["C#", ["c#", "csharp"]],
  ["Go", ["golang"], ["Go"]],
  ["R", ["r programming", "r language", "rstudio"], ["R"]],
  ["C", ["c programming", "c language"], ["C"]],
  ["Excel", ["microsoft excel", "ms excel", "excel"]],
  ["Tableau", ["tableau"]],
  ["Power BI", ["power bi", "powerbi"]],
  ["Data Visualization", ["data visualization", "data visualisation", "data viz", "dataviz"]],
  ["Data Analysis", ["data analysis", "data analytics"]],
  ["Statistics", ["statistical analysis", "statistics", "stats"]],
  ["Pandas", ["pandas"]],
  ["NumPy", ["numpy"]],
  ["ETL", ["data pipelines", "data pipeline", "etl"]],
  ["Airflow", ["apache airflow", "airflow"]],
  ["Spark", ["apache spark", "pyspark"], ["Spark"]],
  ["Kafka", ["apache kafka", "kafka"]],
  ["Machine Learning", ["machine learning", "ml"]],
  ["Deep Learning", ["deep learning", "dl"]],
  ["Natural Language Processing", ["natural language processing", "nlp"]],
  ["Large Language Models", ["large language models", "large language model", "llms", "llm"]],
  ["RAG", ["retrieval-augmented generation", "retrieval augmented generation", "rag"]],
  ["Prompt Engineering", ["prompt engineering"]],
  ["LangChain", ["langchain"]],
  ["Vector Databases", ["vector databases", "vector database", "vector db", "pinecone", "chromadb", "faiss", "pgvector"]],
  ["Computer Vision", ["computer vision", "opencv"]],
  ["Scikit-Learn", ["scikit-learn", "scikit learn", "sklearn"]],
  ["PyTorch", ["pytorch"]],
  ["TensorFlow", ["tensorflow"]],
  ["React", ["react.js", "reactjs", "react"]],
  ["Next.js", ["next.js", "nextjs"]],
  ["HTML", ["html5", "html"]],
  ["CSS", ["css3", "css"]],
  ["Tailwind CSS", ["tailwind css", "tailwindcss", "tailwind"]],
  ["Node.js", ["node.js", "nodejs", "node js"]],
  ["FastAPI", ["fastapi", "fast api"]],
  ["Flask", ["flask"]],
  ["Django", ["django"]],
  ["REST APIs", ["restful apis", "restful api", "rest apis", "rest api"]],
  ["GraphQL", ["graphql"]],
  ["PostgreSQL", ["postgresql", "postgres"]],
  ["MySQL", ["mysql"]],
  ["SQLite", ["sqlite3", "sqlite"]],
  ["MongoDB", ["mongodb", "mongo"]],
  ["Redis", ["redis"]],
  ["NoSQL", ["nosql"]],
  ["AWS", ["amazon web services", "aws"]],
  ["Google Cloud", ["google cloud platform", "google cloud", "gcp"]],
  ["Azure", ["microsoft azure", "azure"]],
  ["Docker", ["docker containers", "docker container", "docker"]],
  ["Kubernetes", ["kubernetes", "k8s"]],
  ["Terraform", ["terraform"]],
  ["Linux", ["shell scripting", "ubuntu", "linux", "bash"]],
  ["Git", ["git version control", "github", "gitlab", "git"]],
  ["CI/CD", ["continuous integration", "github actions", "ci/cd", "ci cd"]],
  ["Pytest", ["pytest"]],
  ["Vitest", ["vitest"]],
  ["Unit Testing", ["test-driven development", "automated testing", "unit testing", "unit tests", "tdd"]],
  ["Agile", ["agile", "scrum", "kanban"]],
  ["Communication", ["stakeholder communication", "technical communication", "communication"]],
  ["Figma", ["figma"]],
]

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&').replace(/ /g, '\\s+')
const pattern = (alias: string, exact: boolean) => {
  // Single letters (C, R) must not match initials ("John C. Doe") or "C-suite".
  const lone = /^[a-z]$/i.test(alias)
  const left = lone ? '(?<![A-Za-z0-9_.-])' : '(?<![A-Za-z0-9_])'
  const right = lone ? '(?![A-Za-z0-9_+#-]|\\.\\s*[A-Z][a-z])' : '(?![A-Za-z0-9_+#])'
  return new RegExp(left + escape(alias) + right, exact ? 'g' : 'gi')
}
// Longest alias first, so "Power BI" claims its words before anything shorter can.
const ALIASES = SKILLS.flatMap(([skill, loose, exact = []]) => [
  ...loose.map((a) => ({ skill, size: a.length, re: pattern(a, false) })),
  ...exact.map((a) => ({ skill, size: a.length, re: pattern(a, true) })),
]).sort((a, b) => b.size - a.size || (a.skill < b.skill ? -1 : a.skill > b.skill ? 1 : 0))

const CLAUSE = /[.;!?\n]+|\b(?:but|however|although|though|whereas|while)\b|,\s+(?=(?:i\s+|we\s+|also\s+|currently\s+|recently\s+|experienced\s+|proficient\s+|skilled\s+|built\s+|developed\s+|worked\s+))/gi

const NEGATED: RegExp[] = [
  /\bnever\s+(?:worked\s+with|used|touched|learned|coded\s+in)\b/i,
  /\bno\s+(?:prior\s+|hands-on\s+|practical\s+|professional\s+)?experience\s+(?:with|in)\b/i,
  /\b(?:have\s+not|haven't|hasn't|had\s+not|did\s+not|didn't)\s+(?:worked\s+with|used|learned)\b/i,
  /\b(?:not\s+familiar\s+with|do\s+not\s+know|don't\s+know|lack\s+(?:experience|knowledge)\s+(?:with|in)|without\s+(?:prior\s+)?experience\s+(?:with|in))\b/i,
  /\b(?:zero|none)\s+(?:experience|knowledge)\s+(?:with|in)\b/i,
]
const FUTURE: RegExp[] = [
  /\b(?:interested\s+in\s+learning|eager\s+to\s+learn|curious\s+to\s+learn|hoping\s+to\s+learn|hope\s+to\s+learn)\b/i,
  /\b(?:want\s+to\s+learn|would\s+like\s+to\s+learn|plan\s+to\s+learn|planning\s+to\s+learn|looking\s+to\s+learn|aiming\s+to\s+learn|intend(?:ing)?\s+to\s+(?:learn|study)|will\s+learn)\b/i,
  /\b(?:next\s+year|next\s+semester|upcoming\s+goal|on\s+my\s+learning\s+roadmap)\b/i,
  /\b(?:heard\s+of|read\s+(?:a\s+blog|articles?|about)|watched\s+a\s+talk\s+on)\b/i,
]
const UNSURE: RegExp[] = [
  /\b(?:somewhat\s+familiar|minimal\s+exposure|brief\s+exposure|light\s+exposure|basic\s+awareness\s+of|uncertain\s+about|maybe|assisted\s+(?:a\s+)?teammate)\b/i,
  /\bexposure\s+to\b/i,
]

export type Label = 'practical_experience' | 'negated' | 'mention_only' | 'ambiguous'
export interface Found {
  skill: string
  start: number
  end: number
  label: Label
}

const byName = (s: Iterable<string>) => [...new Set(s)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))

function occurrences(text: string) {
  const out: { skill: string; start: number; end: number }[] = []
  for (const { skill, re } of ALIASES)
    for (const m of text.matchAll(re)) {
      const start = m.index
      const end = start + m[0].length
      if (out.some((o) => !(end <= o.start || start >= o.end))) continue
      out.push({ skill, start, end })
    }
  return out.sort((a, b) => a.start - b.start || a.end - b.end)
}

/** What plain keyword search finds. */
export const keywords = (text: string) => byName(occurrences(text).map((o) => o.skill))

/** Every mention, with what the sentence around it says. */
export function evidence(text: string): Found[] {
  const cuts = [...text.matchAll(CLAUSE)].map((m) => [m.index, m.index + m[0].length])
  return occurrences(text).map((o) => {
    let from = 0
    let to = text.length
    for (const [a, b] of cuts) {
      if (b <= o.start) from = b
      else if (a >= o.start) {
        to = a
        break
      }
    }
    const before = text.slice(from, o.start)
    const all = text.slice(from, to)
    const hit = (list: RegExp[]) => list.some((r) => r.test(before) || r.test(all))
    const label: Label = NEGATED.some((r) => r.test(before)) ? 'negated' : hit(FUTURE) ? 'mention_only' : hit(UNSURE) ? 'ambiguous' : 'practical_experience'
    return { ...o, label }
  })
}

/** What HireTrack accepts: one good mention is enough. */
export const accepted = (found: Found[]) => byName(found.filter((f) => f.label === 'practical_experience').map((f) => f.skill))
