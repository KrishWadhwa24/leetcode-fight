import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const {Pool} = pg;

export const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max:30,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});

export async function testDbConnection() {
    try{
        const client = await pool.connect();
        console.log("PostgreSQL connected");
        client.release();
    }catch(err)
    {
        console.error("PostgreSQL connection failed:");
        process.exit(1);
    }
}

export async function query(text,params){
    const start = Date.now();
    const res = await pool.query(text,params);
    const duration = Date.now()-start;

    if(process.env.NODE_ENV ==="development")
    {
        console.log("Query",{text,duration,rows:res.rowCount});
    }

    return res;
}