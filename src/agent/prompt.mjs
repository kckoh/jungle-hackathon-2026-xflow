#!/usr/bin/env node
// 실제로 모델에 들어가는 페르소나 프롬프트를 출력: npm run agent:prompt
import { buildInstructions } from './persona.js';
import { loadCatalog } from './tools.js';
console.log(buildInstructions(loadCatalog()));
