const fse = require('fs-extra');
const path = require('path');
const BbPromise = require('bluebird');
const JSZip = require('jszip');
const { addTree, writeZip } = require('./zipTree');

BbPromise.promisifyAll(fse);

const uniqBy = (items, getKey) => {
  const seen = new Set();
  return items.filter((item) => {
    const key = getKey(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

/**
 * Add the vendor helper to the current service tree.
 * @return {Promise}
 */
function addVendorHelper() {
  if (this.options.zip) {
    if (this.serverless.service.package.individually) {
      return BbPromise.resolve(this.targetFuncs)
        .map((f) => {
          f.package ||= {};
          f.package.patterns ||= [];
          f.module ||= '.';

          f.package.patterns.push('unzip_requirements.py');
          return f;
        })
        .then((functions) => uniqBy(functions, (func) => func.module))
        .map((f) => {
          if (this.log) {
            this.log.info(`Adding Python requirements helper to ${f.module}`);
          } else {
            this.serverless.cli.log(
              `Adding Python requirements helper to ${f.module}...`
            );
          }

          return fse.copyAsync(
            path.resolve(__dirname, '../unzip_requirements.py'),
            path.join(this.servicePath, f.module, 'unzip_requirements.py')
          );
        });
    } else {
      if (this.log) {
        this.log.info('Adding Python requirements helper');
      } else {
        this.serverless.cli.log('Adding Python requirements helper...');
      }

      this.serverless.service.package ||= {};
      this.serverless.service.package.patterns ||= [];

      this.serverless.service.package.patterns.push('unzip_requirements.py');

      return fse.copyAsync(
        path.resolve(__dirname, '../unzip_requirements.py'),
        path.join(this.servicePath, 'unzip_requirements.py')
      );
    }
  }
}

/**
 * Remove the vendor helper from the current service tree.
 * @return {Promise} the promise to remove the vendor helper.
 */
function removeVendorHelper() {
  if (this.options.zip && this.options.cleanupZipHelper) {
    if (this.serverless.service.package.individually) {
      return BbPromise.resolve(this.targetFuncs)
        .map((f) => {
          f.module ||= '.';
          return f;
        })
        .then((funcs) => uniqBy(funcs, (f) => f.module))
        .map((f) => {
          if (this.log) {
            this.log.info(
              `Removing Python requirements helper from ${f.module}`
            );
          } else {
            this.serverless.cli.log(
              `Removing Python requirements helper from ${f.module}...`
            );
          }
          return fse.removeAsync(
            path.join(this.servicePath, f.module, 'unzip_requirements.py')
          );
        });
    } else {
      if (this.log) {
        this.log.info('Removing Python requirements helper');
      } else {
        this.serverless.cli.log('Removing Python requirements helper...');
      }
      return fse.removeAsync(
        path.join(this.servicePath, 'unzip_requirements.py')
      );
    }
  }
}

/**
 * Zip up .serverless/requirements or .serverless/[MODULE]/requirements.
 * @return {Promise} the promise to pack requirements.
 */
function packRequirements() {
  if (this.options.zip) {
    if (this.serverless.service.package.individually) {
      return BbPromise.resolve(this.targetFuncs)
        .filter((func) => {
          return (
            func.runtime || this.serverless.service.provider.runtime
          ).match(/^python.*/);
        })
        .map((f) => {
          f.module ||= '.';
          return f;
        })
        .then((funcs) => uniqBy(funcs, (f) => f.module))
        .map((f) => {
          let packProgress;
          if (this.progress && this.log) {
            packProgress = this.progress.get(
              `python-pack-requirements-${f.module}`
            );
            packProgress.update(
              `Zipping required Python packages for ${f.module}`
            );
            this.log.info(`Zipping required Python packages for ${f.module}`);
          } else {
            this.serverless.cli.log(
              `Zipping required Python packages for ${f.module}...`
            );
          }
          f.package.patterns.push(`${f.module}/.requirements.zip`);
          return addTree(new JSZip(), `.serverless/${f.module}/requirements`)
            .then((zip) => writeZip(zip, `${f.module}/.requirements.zip`))
            .finally(() => packProgress && packProgress.remove());
        });
    } else {
      let packProgress;
      if (this.progress) {
        packProgress = this.progress.get(`python-pack-requirements`);
      } else {
        this.serverless.cli.log('Zipping required Python packages...');
      }
      this.serverless.service.package.patterns.push('.requirements.zip');
      return addTree(new JSZip(), '.serverless/requirements')
        .then((zip) =>
          writeZip(zip, path.join(this.servicePath, '.requirements.zip'))
        )
        .finally(() => packProgress && packProgress.remove());
    }
  }
}

module.exports = { addVendorHelper, removeVendorHelper, packRequirements };
