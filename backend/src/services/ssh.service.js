const { Client } = require('ssh2');

const SSH_CONFIG = {
  host:     '127.0.0.1',
  port:     2222,
  username: 'auditeur',
  password: 'ghof123',
};

function executeSSHCommand(command) {
  return new Promise((resolve, reject) => {
    const conn = new Client();
    conn.on('ready', () => {
      conn.exec(command, (err, stream) => {
        if (err) { conn.end(); return reject(err); }
        let output = '';
        stream.on('data', d => output += d);
        stream.stderr.on('data', d => output += d);
        stream.on('close', () => { conn.end(); resolve(output.trim()); });
      });
    })
    .on('error', reject)
    .connect(SSH_CONFIG);
  });
}

module.exports = { executeSSHCommand, SSH_CONFIG };