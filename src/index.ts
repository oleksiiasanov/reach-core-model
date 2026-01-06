#!/usr/bin/env node
/**
 * CLI entry point for the auction-based ads simulator.
 * 
 * Parses command-line arguments, loads configuration, and runs the simulation.
 */

import * as fs from "fs";
import * as path from "path";
import {
  loadTrafficTimeseries,
  loadAds,
  loadCampaigns,
  loadCategoryParams,
} from "./io/loaders";
import { runSimulation, SimulationConfig, SimulationInputs } from "./sim/engine";
import { writeReports } from "./reporting/reports";

interface CliArgs {
  inputs: string;
  out: string;
  date: string;
  seed?: number;
  config?: string;
}

/**
 * Parse command-line arguments.
 */
function parseArgs(): CliArgs {
  const args = process.argv.slice(2);
  const parsed: Partial<CliArgs> = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === "--inputs" && i + 1 < args.length) {
      parsed.inputs = args[++i]!;
    } else if (arg === "--out" && i + 1 < args.length) {
      parsed.out = args[++i]!;
    } else if (arg === "--date" && i + 1 < args.length) {
      parsed.date = args[++i]!;
    } else if (arg === "--seed" && i + 1 < args.length) {
      parsed.seed = parseInt(args[++i]!, 10);
    } else if (arg === "--config" && i + 1 < args.length) {
      parsed.config = args[++i]!;
    } else if (arg === "--help" || arg === "-h") {
      printUsage();
      process.exit(0);
    }
  }

  // Validate required arguments
  if (!parsed.inputs || !parsed.out || !parsed.date) {
    console.error("Error: Missing required arguments");
    printUsage();
    process.exit(1);
  }

  // Validate date format
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(parsed.date)) {
    console.error(`Error: Invalid date format: ${parsed.date}. Use YYYY-MM-DD format (e.g., 2026-01-01)`);
    process.exit(1);
  }

  return parsed as CliArgs;
}

/**
 * Print usage information.
 */
function printUsage(): void {
  console.log(`
Usage: npm run simulate -- [options]

Required arguments:
  --inputs <dir>     Input data directory containing CSV files
  --out <dir>        Output directory for report CSV files
  --date <YYYY-MM-DD> Simulation date (e.g., 2026-01-01)

Optional arguments:
  --seed <number>    RNG seed for deterministic runs (default: 42)
  --config <path>    Path to configuration file (YAML or JSON)
  --help, -h         Show this help message

Examples:
  npm run simulate -- --inputs ./data --out ./out --date 2026-01-01
  npm run simulate -- --inputs ./data --out ./out --date 2026-01-01 --seed 123
  npm run simulate -- --inputs ./data --out ./out --date 2026-01-01 --config config/sim.yaml
`);
}

/**
 * Default configuration values.
 */
function getDefaultConfig(): SimulationConfig {
  return {
    timeBucketMinutes: 5,
    slotsPerRequest: 40,
    sponsoredShare: 0.2,
    minBid: 0.01,
    bidStep: 0.01,
    pacingTolerance: 0.1,
    hardOverspendTolerance: 0.2,
    cooldownMinutes: 60,
    sellerCapCompetitionThreshold: 50,
    sellerCapPerPage: 1,
    sellerCapPaidExcess: 1,
    seed: 42,
  };
}

/**
 * Load configuration file (if provided) and merge with defaults.
 */
function loadConfig(configPath?: string, seed?: number): SimulationConfig {
  const defaults = getDefaultConfig();
  
  // Override seed from CLI if provided
  if (seed !== undefined) {
    defaults.seed = seed;
  }

  if (!configPath) {
    return defaults;
  }

  if (!fs.existsSync(configPath)) {
    console.error(`Error: Config file not found: ${configPath}`);
    process.exit(1);
  }

  const content = fs.readFileSync(configPath, "utf-8");
  const ext = path.extname(configPath).toLowerCase();

  try {
    let configData: Record<string, any> = {};
    if (ext === ".json") {
      configData = JSON.parse(content);
    } else if (ext === ".yaml" || ext === ".yml") {
      // For MVP, we'll use a simple approach or require js-yaml
      // For now, just return defaults and document that YAML support requires js-yaml
      console.warn(`Warning: YAML config files require js-yaml package. JSON config recommended for MVP.`);
      return defaults;
    } else {
      console.error(`Error: Unsupported config file format: ${ext}. Use .json or .yaml`);
      process.exit(1);
    }

    // Merge config data with defaults
    const config: SimulationConfig = {
      ...defaults,
      ...configData,
    };

    // CLI seed overrides config seed
    if (seed !== undefined) {
      config.seed = seed;
    }

    return config;
  } catch (error) {
    console.error(`Error: Failed to parse config file: ${error}`);
    process.exit(1);
  }
}

/**
 * Validate input directory and files.
 */
function validateInputs(inputsDir: string): void {
  if (!fs.existsSync(inputsDir)) {
    console.error(`Error: Input directory not found: ${inputsDir}`);
    process.exit(1);
  }

  const requiredFiles = [
    "traffic_timeseries.csv",
    "ads.csv",
    "campaigns.csv",
    "category_params.csv",
  ];

  const missing = requiredFiles.filter(
    (file) => !fs.existsSync(path.join(inputsDir, file))
  );

  if (missing.length > 0) {
    console.error(`Error: Missing required input files in ${inputsDir}:`);
    missing.forEach((file) => console.error(`  - ${file}`));
    process.exit(1);
  }
}

/**
 * Main CLI function.
 */
function main(): void {
  console.log("=== Auction-Based Ads Simulator ===\n");

  const args = parseArgs();
  const config = loadConfig(args.config);

  console.log(`Input directory: ${args.inputs}`);
  console.log(`Output directory: ${args.out}`);
  console.log(`Simulation date: ${args.date}`);
  console.log(`Seed: ${args.seed || 42}`);
  if (args.config) {
    console.log(`Config file: ${args.config}`);
  }
  console.log();

  // Validate inputs
  validateInputs(args.inputs);

  // Parse date
  const simulationDate = new Date(args.date + "T00:00:00Z");
  if (isNaN(simulationDate.getTime())) {
    console.error(`Error: Invalid date: ${args.date}`);
    process.exit(1);
  }

  // Load configuration
  const simConfig = loadConfig(args.config, args.seed);

  try {
    console.log("Loading input files...");
    const traffic = loadTrafficTimeseries(
      path.join(args.inputs, "traffic_timeseries.csv")
    );
    const ads = loadAds(path.join(args.inputs, "ads.csv"));
    const campaigns = loadCampaigns(path.join(args.inputs, "campaigns.csv"));
    const categoryParams = loadCategoryParams(
      path.join(args.inputs, "category_params.csv")
    );

    console.log(`  Loaded ${traffic.length} traffic rows`);
    console.log(`  Loaded ${ads.length} ads`);
    console.log(`  Loaded ${campaigns.length} campaigns`);
    console.log(`  Loaded ${categoryParams.length} category params`);
    console.log();

    console.log("Running simulation...");
    const inputs: SimulationInputs = {
      traffic,
      ads,
      campaigns,
      categoryParams,
      simulationDate,
    };

    const startTime = Date.now();
    const results = runSimulation(inputs, simConfig);
    const duration = Date.now() - startTime;

    console.log(`  Simulation completed in ${(duration / 1000).toFixed(2)}s`);
    console.log();

    console.log("Generating reports...");
    writeReports(results, args.out);
    console.log(`  Reports written to: ${path.resolve(args.out)}`);
    console.log("    - seller_daily_report.csv");
    console.log("    - scope_daily_report.csv");
    console.log("    - category_timeseries_report.csv");
    console.log();

    console.log("✅ Simulation complete!");
  } catch (error) {
    console.error("Error:", error);
    process.exit(1);
  }
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error("Error:", error);
    process.exit(1);
  }
}

