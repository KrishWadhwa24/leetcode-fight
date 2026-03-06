import { query } from "../config/db";
import { setRoom, getRoom, getAllPublicWaitingRooms } from "../config/redis.js";

const WORDS = ["FIRE", "BOLT", "STORM", "NOVA", "BLAZE", "HAWK", "CLAW", "TIDE", "IRON", "VOID"];

export function generateRoomCode() {
    const word = WORD[Math.floor(Math.random() * WORDS.length)];
    const num = Math.floor(1000 + Math.random() * 9800);

    return `${word}-${num}`;
}

export async function createRoom({ hostId, type = "private", totalRounds = 3, difficulty = "mixed" }) {
    const roomCode = generateRoomCode();

    const result = await query(
        `INSERT INTO matches(room_code,type,status,total_rounds,difficulty,host_id)
        VALUES ($1,$2,'waiting',$3,$4,$5)
        RETURNING *`,
        [roomCode, type, totalRounds, difficulty, hostId]
    );

    const match = result.rows[0];

    await query(
        `INSERT INTO match_players (match_id,user_id) VALUES ($1,$2)`,
        [match.id, hostId]
    );

    const roomData = {
        id: match.id,
        roomCode,
        type,
        status: "waiting",
        totalRounds,
        difficulty,
        hostId,
        currentRound: 0,
        players: [hostId],
        createdAy: Date.now(),
    };

    await setRoom(roomCode, roomData);
}

export async function joinRoom({ roomCode, userId }) {
    const room = await getRoom(roomCode);

    if (!room)
        throw new Error("Room not found");
    if (room.status !== "waiting")
        throw new Error("Room already started");

    if (room.players.includes(userId))
        throw new Error("Already in room");

    if (room.players.length >= 5)
        throw new Error("Room is full");

    await query(
        `INSERT INTO match_players (match_id,user_id)
        VALUES ($1,$2) ON CONFLICT (match_id,user_id) DO NOTHING`,
        [room.id, userId]
    );

    room.players.push(userId);
    await setRoom(roomCode, room);

    return room;
}

export async function findOrCreatePublicRoom({ userId, difficulty }) {
    const waitingRooms = await getAllPublicWaitingRooms();

    const suitable = waitingRooms.find(
        (r) =>
            r.players.length < 4 &&
            !r.players.includes(userId) &&
            (r.difficulty === difficulty || r.difficulty === "mixed")
    );

    if (suitable) {
        await joinRoom({ roomCode: suitable.roomCode, userId });
        return { roomCode: suitable.roomCode, created: false };
    }

    const { roomCode } = await createRoom({
        hostId: userId,
        type: "public",
        difficulty,
    });

    return { roomCode, created: true };
}

export async function getRoomWithPlayers(roomCode) {
    const result = await query(
        `SELECT m.*,
        json_agg(json_build_object(
        'id',u.id,
        'username',u.username,
        'elo',u.elo,
        'score',mp.score,
        'isReady',mp.is_ready
        )) as players
        FROM matches m
        JOIN match_players mp ON mp.match_id = m.id
        JOIN users u ON u.id = mp.user_id
        WHERE m.room_code = $1
        GROUP BY m.id `,
        [roomCode]
    );

    return result.rows[0] || null;
}

export async function pickQuestionForRound({ matchId, roomCode, roundNum, difficulty }) {
    const room = await getRoom(roomCode);

    const usedResult = await query(
        `SELECT question_id FROM match_rounds WHERE match_id= $1`,
        [matchId]
    );

    const usedIds = usedResult.rows.map((r) => r.question_id);
    let diff = difficulty;
    if (difficulty === "mixed") {
        const diffs = ["easy", "medium", "hard"];
        diff = diffs[roundNum % 3];
    }

    let questionQuery = `
    SELECT id, title, slug, difficulty, description, constraints, examples, tags
    FROM questions
    WHERE difficulty = $1
  `;
    const params = [diff];

    if (usedIds.length > 0) {
        questionQuery += ` AND id != ALL($2::uuid[])`;
        params.push(usedIds);
    }
    questionQuery += ` ORDER BY RANDOM() LIMIT 1`;

    const result = await query(questionQuery, params);
    const question = result.rows[0];
    if (!question) throw new Error("No questions available for this difficulty");

    const roundResult = await query(
        `INSERT INTO match_rounds (match_id, question_id, round_num, started_at)
     VALUES ($1, $2, $3, NOW())
     RETURNING *`,
        [matchId, question.id, roundNum]
    );

    return { question, round: roundResult.rows[0] };
}
