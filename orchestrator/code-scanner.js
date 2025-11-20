// ==================================================
// FILE: /var/www/whatiris/.els/code-scanner.js
// ==================================================
// Code Scanner: Real-time project state scanning
// ==================================================

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

class CodeScanner {
  constructor(projectDir = '/var/www/whatiris') {
    this.projectDir = projectDir;
    this.scanResult = {};
  }

  // ==================================================
  // SCAN FILE STRUCTURE
  // ==================================================

  scanFileStructure() {
    console.log('\n📁 STEP 1: Scanning file structure...');

    try {
      const allFiles = [];
      const recentFiles = [];
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

      const walkDir = (dir, maxDepth = 3, currentDepth = 0) => {
        if (currentDepth > maxDepth) return;

        try {
          const entries = fs.readdirSync(dir);

          entries.forEach(entry => {
            if (['node_modules', '.git', '.els', 'dist', 'build'].includes(entry)) return;

            const fullPath = path.join(dir, entry);
            const stat = fs.statSync(fullPath);

            if (stat.isFile()) {
              const file = {
                path: fullPath.replace(this.projectDir, ''),
                size: stat.size,
                modified: stat.mtime,
                extension: path.extname(entry)
              };

              allFiles.push(file);

              if (stat.mtime > oneHourAgo) {
                recentFiles.push(file);
              }
            } else if (stat.isDirectory()) {
              walkDir(fullPath, maxDepth, currentDepth + 1);
            }
          });
        } catch (err) {
          // Silently skip inaccessible directories
        }
      };

      walkDir(this.projectDir);

      const byExtension = {};
      allFiles.forEach(file => {
        const ext = file.extension || 'no-ext';
        byExtension[ext] = (byExtension[ext] || 0) + 1;
      });

      this.scanResult.files = {
        totalFiles: allFiles.length,
        recentlyEdited: recentFiles.length,
        byExtension,
        recent: recentFiles.slice(0, 5)
      };

      console.log(`   ✅ Files: ${allFiles.length} total, ${recentFiles.length} recent`);
      return this.scanResult.files;
    } catch (err) {
      console.error(`   ❌ Error scanning files: ${err.message}`);
      return { error: err.message };
    }
  }

  // ==================================================
  // CHECK GIT STATUS
  // ==================================================

  checkGitStatus() {
    console.log('\n🔧 STEP 2: Checking git status...');

    try {
      // Verify git repo
      execSync('git status', { cwd: this.projectDir, stdio: 'pipe' });
    } catch {
      console.log(`   ℹ️  Not a git repository`);
      this.scanResult.git = { isGitRepo: false };
      return this.scanResult.git;
    }

    try {
      const branch = execSync('git branch --show-current', { cwd: this.projectDir })
        .toString().trim();

      const status = execSync('git status --porcelain', { cwd: this.projectDir })
        .toString()
        .split('\n')
        .filter(line => line.trim());

      const lastCommit = execSync('git log --oneline -1', { cwd: this.projectDir })
        .toString().trim();

      this.scanResult.git = {
        isGitRepo: true,
        branch,
        uncommitted: status.length,
        status: status.slice(0, 3),
        lastCommit,
        isClean: status.length === 0
      };

      console.log(`   ✅ Branch: ${branch} (${status.length} uncommitted)`);
      return this.scanResult.git;
    } catch (err) {
      console.error(`   ⚠️  Error checking git: ${err.message}`);
      return { error: err.message };
    }
  }

  // ==================================================
  // PARSE ERROR LOGS
  // ==================================================

  parseErrorLogs() {
    console.log('\n⚠️  STEP 3: Parsing error logs...');

    try {
      const logDir = path.join(this.projectDir, '.els');
      const logFile = path.join(logDir, 'current-errors.log');

      if (!fs.existsSync(logFile)) {
        console.log(`   ℹ️  No error log found`);
        this.scanResult.errors = { errors: [], errorCount: 0 };
        return this.scanResult.errors;
      }

      const content = fs.readFileSync(logFile, 'utf-8');
      const lines = content.split('\n').filter(l => l.trim());

      const errors = lines
        .filter(line => line.includes('ERROR') || line.includes('Error'))
        .slice(0, 10)
        .map(line => ({
          message: line.substring(0, 100),
          severity: line.includes('CRITICAL') ? 'CRITICAL' : 'HIGH',
          timestamp: new Date()
        }));

      this.scanResult.errors = {
        errors,
        errorCount: lines.length,
        recentError: errors[0] || null
      };

      console.log(`   ${errors.length > 0 ? '⚠️' : '✅'} Errors: ${errors.length} found`);
      return this.scanResult.errors;
    } catch (err) {
      console.error(`   ⚠️  Error parsing logs: ${err.message}`);
      return { error: err.message };
    }
  }

  // ==================================================
  // CHECK DEPENDENCIES
  // ==================================================

  checkDependencies() {
    console.log('\n📦 STEP 4: Checking dependencies...');

    try {
      const packagePath = path.join(this.projectDir, 'package.json');

      if (!fs.existsSync(packagePath)) {
        console.log(`   ℹ️  No package.json found`);
        this.scanResult.dependencies = { hasPackage: false };
        return this.scanResult.dependencies;
      }

      try {
        execSync('npm list --depth=0', { cwd: this.projectDir, stdio: 'pipe' });
      } catch (err) {
        console.log(`   ⚠️  npm dependencies not installed`);
        this.scanResult.dependencies = { hasPackage: true, installed: false };
        return this.scanResult.dependencies;
      }

      let outdated = 0;
      try {
        const outdatedOutput = execSync('npm outdated', { cwd: this.projectDir, stdio: 'pipe' })
          .toString();
        outdated = outdatedOutput.split('\n').filter(l => l.trim()).length - 1;
      } catch {
        // npm outdated might fail, that's ok
      }

      let vulnerabilities = 0;
      try {
        const auditOutput = execSync('npm audit --json', { cwd: this.projectDir, stdio: 'pipe' })
          .toString();
        const auditData = JSON.parse(auditOutput);
        vulnerabilities = auditData.metadata?.vulnerabilities?.total || 0;
      } catch {
        // audit might fail
      }

      this.scanResult.dependencies = {
        hasPackage: true,
        installed: true,
        outdatedCount: Math.max(0, outdated),
        vulnerabilities,
        status: vulnerabilities === 0 ? 'healthy' : 'check-vulnerabilities'
      };

      console.log(`   ✅ Dependencies: ${this.scanResult.dependencies.outdatedCount} outdated, ${vulnerabilities} vulnerabilities`);
      return this.scanResult.dependencies;
    } catch (err) {
      console.error(`   ⚠️  Error checking dependencies: ${err.message}`);
      return { error: err.message };
    }
  }

  // ==================================================
  // CHECK ENVIRONMENT
  // ==================================================

  checkEnvironment() {
    console.log('\n⚙️  STEP 5: Checking environment...');

    try {
      const envPath = path.join(this.projectDir, '.env');

      this.scanResult.environment = {
        nodeVersion: process.version,
        environment: process.env.NODE_ENV || 'development',
        platform: process.platform,
        debugMode: process.env.DEBUG === 'true',
        hasEnvFile: fs.existsSync(envPath),
        apiKeySet: !!process.env.ERRORS_API_KEY,
        status: 'ok'
      };

      console.log(`   ✅ Node: ${this.scanResult.environment.nodeVersion}`);
      console.log(`   ✅ Environment: ${this.scanResult.environment.environment}`);
      return this.scanResult.environment;
    } catch (err) {
      console.error(`   ⚠️  Error checking environment: ${err.message}`);
      return { error: err.message };
    }
  }

  // ==================================================
  // FULL SCAN
  // ==================================================

  async fullScan() {
    console.log('\n' + '═'.repeat(60));
    console.log('🔍 CODE SCANNER - FULL PROJECT SCAN');
    console.log('═'.repeat(60));

    console.log(`\n📍 Scanning: ${this.projectDir}`);

    this.scanFileStructure();
    this.checkGitStatus();
    this.parseErrorLogs();
    this.checkDependencies();
    this.checkEnvironment();

    this.generateReport();

    return this.scanResult;
  }

  // ==================================================
  // GENERATE REPORT
  // ==================================================

  generateReport() {
    console.log('\n' + '═'.repeat(60));
    console.log('📊 SCAN REPORT');
    console.log('═'.repeat(60));

    console.log('\n📁 FILES:');
    console.log(`   Total: ${this.scanResult.files?.totalFiles || 0}`);
    console.log(`   Recently edited: ${this.scanResult.files?.recentlyEdited || 0}`);

    console.log('\n🔧 GIT:');
    if (this.scanResult.git?.isGitRepo) {
      console.log(`   Branch: ${this.scanResult.git.branch}`);
      console.log(`   Uncommitted: ${this.scanResult.git.uncommitted}`);
      console.log(`   Status: ${this.scanResult.git.isClean ? '✅ Clean' : '⚠️ Changes'}`);
    } else {
      console.log(`   ℹ️  Not a git repo`);
    }

    console.log('\n⚠️  ERRORS:');
    console.log(`   Count: ${this.scanResult.errors?.errorCount || 0}`);
    if (this.scanResult.errors?.recentError) {
      console.log(`   Recent: ${this.scanResult.errors.recentError.message.substring(0, 50)}...`);
    }

    console.log('\n📦 DEPENDENCIES:');
    console.log(`   Installed: ${this.scanResult.dependencies?.installed ? '✅' : '❌'}`);
    console.log(`   Outdated: ${this.scanResult.dependencies?.outdatedCount || 0}`);
    console.log(`   Vulnerabilities: ${this.scanResult.dependencies?.vulnerabilities || 0}`);

    console.log('\n⚙️  ENVIRONMENT:');
    console.log(`   Node: ${this.scanResult.environment?.nodeVersion}`);
    console.log(`   ENV: ${this.scanResult.environment?.environment}`);
    console.log(`   .env file: ${this.scanResult.environment?.hasEnvFile ? '✅' : '❌'}`);

    console.log('\n' + '═'.repeat(60));
    console.log('✅ SCAN COMPLETE - System ready for next steps!');
    console.log('═'.repeat(60));
  }
}

// ==================================================
// CLI EXECUTION
// ==================================================

if (require.main === module) {
  const scanner = new CodeScanner('/var/www/whatiris');
  scanner.fullScan().catch(err => {
    console.error('\n❌ SCAN ERROR:', err.message);
    process.exit(1);
  });
}

module.exports = { CodeScanner };
