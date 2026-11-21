import path from 'node:path';
import jsreport from 'jsreport';

const reporter = jsreport({
  configFile: path.join(import.meta.dirname, 'jsreport.config.json'),
});

reporter
  .init()
  .then(() => console.log('jsreport Studio en http://localhost:5488'))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
