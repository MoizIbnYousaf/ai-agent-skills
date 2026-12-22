#!/usr/bin/env node

import { loadCatalogData } from '../src/catalog/data.js';
import { writeGeneratedDocs } from '../src/catalog/docs.js';

const data = loadCatalogData();
writeGeneratedDocs(data);

console.log(`Rendered docs for ${data.skills.length} skills.`);
