import mysql from "mysql2/promise";

const host = process.env.SQL_SERVER || "127.0.0.1";
const port = Number(process.env.SQL_PORT || "3306");
const user = process.env.SQL_USER || "root";
const password = process.env.SQL_PASS || "";
const database = process.env.SQL_DB || "pgso_vtirms";

async function inspect() {
  const connection = await mysql.createConnection({ host, port, user, password, database });
  const [users]: any = await connection.query("SELECT id, employee_id, full_name, email, role FROM users");
  console.log("Users:", users);
  await connection.end();
}

inspect().catch(console.error);
