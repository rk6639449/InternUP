"use client";

import { useState } from "react";

type University = { id: string; name: string };
type College = { id: string; university_id: string; name: string };
type Program = { id: string; college_id: string; name: string };

export function InstitutionSelects({
  universities,
  colleges,
  programs,
  initial,
}: {
  universities: University[];
  colleges: College[];
  programs: Program[];
  initial?: { university_id: string | null; college_id: string | null; academic_program_id: string | null } | null;
}) {
  const [universityId, setUniversityId] = useState(initial?.university_id ?? "");
  const [collegeId, setCollegeId] = useState(initial?.college_id ?? "");
  const [programId, setProgramId] = useState(initial?.academic_program_id ?? "");
  const filteredColleges = colleges.filter((college) => college.university_id === universityId);
  const filteredPrograms = programs.filter((program) => program.college_id === collegeId);

  return (
    <>
      <label>University
        <select name="universityId" value={universityId} onChange={(event) => { setUniversityId(event.target.value); setCollegeId(""); setProgramId(""); }} className="mt-1 block w-full rounded border p-3">
          <option value="">Skip for now</option>
          {universities.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
        </select>
      </label>
      <label>College
        <select name="collegeId" value={collegeId} onChange={(event) => { setCollegeId(event.target.value); setProgramId(""); }} disabled={!universityId} className="mt-1 block w-full rounded border p-3 disabled:bg-zinc-100">
          <option value="">Skip for now</option>
          {filteredColleges.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
        </select>
      </label>
      <label>Program
        <select name="programId" value={programId} onChange={(event) => setProgramId(event.target.value)} disabled={!collegeId} className="mt-1 block w-full rounded border p-3 disabled:bg-zinc-100">
          <option value="">Skip for now</option>
          {filteredPrograms.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
        </select>
      </label>
    </>
  );
}
