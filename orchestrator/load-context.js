#!/usr/bin/env node
// ==================================================
// FILE: /var/www/whatiris/.els/load-context.js
// ==================================================

const fs = require('fs');
const path = require('path');

class ContextLoader {
  constructor(workingDir = '/var/www/whatiris') {
    this.workingDir = workingDir;
    this.metadataPath = path.join(workingDir, '.els', '.metadata.json');
  }

  loadMetadata() {
    try {
      if (!fs.existsSync(this.metadataPath)) {
        console.log('⚠️  No metadata found. Please run detect-project.js first.');
        return null;
      }

      const metadata = JSON.parse(fs.readFileSync(this.metadataPath, 'utf-8'));
      console.log(`✅ Loaded metadata: ${metadata.detectedProject}`);
      return metadata;
    } catch (err) {
      console.error(`❌ Error loading metadata: ${err.message}`);
      return null;
    }
  }

  async loadProjectContext(project) {
    console.log(`\n📂 Loading context for: ${project}`);
    console.log('─'.repeat(50));

    const context = {
      project: project,
      files: [],
      summary: {}
    };

    const searchPaths = [
      this.workingDir,
      path.join(this.workingDir, '.els', 'context'),
      path.join(this.workingDir, 'docs'),
      path.join(process.env.HOME || '/root', '.els-context')
    ];

    const contextPatterns = [
      'ELS-ACTIVE-CONTEXT.md',
      'PHASE-*-COMPLETION-REPORT.md',
      'VIA-PROJECT-STATUS.md',
      'SHOPWARE-PROJECT-CONTEXT.md'
    ];

    for (const pattern of contextPatterns) {
      for (const searchPath of searchPaths) {
        if (pattern.includes('*')) {
          try {
            const files = fs.readdirSync(searchPath);
            const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');

            for (const file of files) {
              if (regex.test(file)) {
                const fullPath = path.join(searchPath, file);
                this.loadContextFile(fullPath, context);
              }
            }
          } catch (err) {
            // Directory doesn't exist, continue
          }
        } else {
          const filepath = path.join(searchPath, pattern);
          if (fs.existsSync(filepath)) {
            this.loadContextFile(filepath, context);
          }
        }
      }
    }

    console.log(`\n✅ Loaded ${context.files.length} context files`);
    return context;
  }

  loadContextFile(filepath, context) {
    try {
      const content = fs.readFileSync(filepath, 'utf-8');
      const filename = path.basename(filepath);
      const stats = fs.statSync(filepath);

      context.files.push({
        name: filename,
        path: filepath,
        size: stats.size,
        modified: stats.mtime,
        lines: content.split('\n').length,
        loaded: true
      });

      console.log(`  ✅ ${filename} (${content.split('\n').length} lines)`);
    } catch (err) {
      console.error(`  ❌ Error loading ${filepath}: ${err.message}`);
    }
  }

  generateSummary(metadata, context) {
    return {
      timestamp: new Date().toISOString(),
      project: metadata.detectedProject,
      confidence: metadata.confidence,
      contextFilesLoaded: context.files.length,
      contextSize: context.files.reduce((sum, f) => sum + f.size, 0),
      files: context.files.map(f => ({
        name: f.name,
        size: f.size,
        lines: f.lines,
        modified: f.modified
      })),
      nextSteps: [
        `1. Review ${metadata.detectedProject}-ACTIVE-CONTEXT.md`,
        "2. Check latest completion reports",
        "3. Review recent decisions",
        "4. Ready to continue work!"
      ]
    };
  }

  async load() {
    console.log('\n' + '═'.repeat(50));
    console.log('🔄 FULL CONTEXT LOAD');
    console.log('═'.repeat(50));

    const metadata = this.loadMetadata();
    if (!metadata) return null;

    const context = await this.loadProjectContext(metadata.detectedProject);
    const summary = this.generateSummary(metadata, context);

    try {
      const summaryPath = path.join(this.workingDir, '.els', '.context-summary.json');
      fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));
      console.log(`\n✅ Context summary saved to: ${summaryPath}`);
    } catch (err) {
      console.error(`❌ Error saving summary: ${err.message}`);
    }

    console.log('\n' + '─'.repeat(50));
    console.log('📊 CONTEXT LOAD SUMMARY');
    console.log('─'.repeat(50));
    console.log(`Project: ${metadata.detectedProject}`);
    console.log(`Confidence: ${metadata.confidence}%`);
    console.log(`Files Loaded: ${context.files.length}`);
    console.log(`Total Size: ${(summary.contextSize / 1024).toFixed(2)} KB`);
    console.log(`Status: ✅ Ready for use`);

    console.log('\n' + '─'.repeat(50));
    console.log('🎯 NEXT STEPS');
    console.log('─'.repeat(50));
    summary.nextSteps.forEach(step => console.log(`   ${step}`));

    return { metadata, context, summary };
  }
}

if (require.main === module) {
  const loader = new ContextLoader();
  loader.load().catch(err => {
    console.error('❌ Error:', err.message);
    process.exit(1);
  });
}

module.exports = { ContextLoader };
