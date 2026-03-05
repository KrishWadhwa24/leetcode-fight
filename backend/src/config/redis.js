import { createClient } from "redis";
import dotenc from "dotenv";

dotenv.config();

export const redisClient = createClient({
    url: process.env.REDIS_URL || "redis://localhost:6380",
});


redisClient.on("error",(err)=> console.error("Redis error:",err));

export async function connectRedis()
{
    await redisClient.connect();
    console.log("Redis Connected");

}

export async function setRoom(roomCode,data,ttlSecond=7200)
{
    await redisClient.setEx(`room:${roomCode}`,ttlSecond,JSON.stringify(data));
}

export async function getRoom(roomCode)
{
    const data = await redisClient.get(`room:${roomCode}`);
    return data ? JSON.parse(data): null;
}

export async function deleteRoom(roomCode)
{
    await redisClient.del(`room:${roomCode}`);
}

export async function getAllPublicWaitingRooms()
{
    const keys = await redisClient.keys("room:*");

    const rooms = [];

    for(const key of keys)
    {
        const data = await redisClient.get(key);
        if(data)
        {
            const room = JSON.parse(data);
            if(room.type === "public" && room.status ==="waiting")
            {
                rooms.push(room);
            }
        }
    }

    return rooms;
}

export async function setRoundTimer(roomCode,round,endsAt)
{
    await redisClient.setEx(
        `timer:${roomCode}:${round}`,
        3600,
        endsAt.toString()
    );
};

export async function getRoundTimer(roomCode,round)
{
    const val = await redisClient.get(`timer:${roomCode}:${round}`);

    return val? parseInt(val) : null;
}

