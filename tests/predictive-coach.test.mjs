import test from "node:test";
import assert from "node:assert/strict";
import { projectionInput, assembleProjection } from "../src/features/ai/projection.ts";
import cvs from "../src/data/demo/cvs.json" with { type: "json" };

const input = { goal: { currentRole:"Analyste", target:"data", sector:"Numérique", location:"Bruxelles", months:6 }, cv:cvs[1] };
const evidence = { occupation:"Analyste", occupationUrl:"https://example.test/role", skills:[{name:"SQL",url:"https://example.test/sql"},{name:"Python",url:"https://example.test/python"}],
  courses:[{title:"Python",url:"https://example.test/course",description:"Exercices Python"}], market:null, notices:[], checkedAt:"2026-01-01" };
const generated = { matched:[{skill:0,cv:0}],priorities:[{skill:1,reason:"Pratiquer sur un projet."}],feasibility:"À vérifier selon le temps disponible.",
  exercise:"Analyser une table.",successCriterion:"Calculs reproductibles.",courses:[{course:0,skills:[1]}] };
test("retourne les titres et liens des sources et les rapprochements du CV",()=>{
  assert.equal(projectionInput.safeParse(input).success,true);
  const result=assembleProjection(input,evidence,generated);
  assert.equal(result.coverage,50);
  assert.equal(result.training[0].gapShare,100);
  assert.equal(result.training[0].url,evidence.courses[0].url);
  assert.equal(result.matched[0].evidence,"SQL");
  assert.equal(result.market,null);
});
test("rejette les sources inventées, les omissions et les compétences déjà couvertes",()=>{
  for(const override of [{courses:[{course:2,skills:[1]}]},{courses:[{course:0,skills:[0]}]},{priorities:[]},{matched:[{skill:0,cv:99}]}])
    assert.throws(()=>assembleProjection(input,evidence,{...generated,...override}));
});
