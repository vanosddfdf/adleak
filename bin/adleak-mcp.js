#!/usr/bin/env node
import { serve } from '../src/mcp.js';

await serve(process.stdin, process.stdout);
