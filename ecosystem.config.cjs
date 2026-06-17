module.exports = {
  apps: [{
    name: "es-migration",
    script: "server/scripts/indexMongoToEs.py",
    interpreter: "python3",
    args: "--reset",
    env: {
      MONGODB_URI: "mongodb://ProspctAdmin:Prospct.io@127.0.0.1:27017/prospct?authSource=admin",
      ES_NODE: "http://109.199.103.178:9200",
      ES_USERNAME: "elastic",
      ES_PASSWORD: "yvUyjmlS3EkEF9MMoh4L",
    },
    max_restarts: 100,
    restart_delay: 10000,
    exp_backoff_restart_delay: 30000,
    max_memory_restart: "2G",
    out_file: "/var/PROSPCT/migration_pm2.log",
    error_file: "/var/PROSPCT/migration_pm2_err.log",
    merge_logs: true,
    autorestart: true,
  }]
};
