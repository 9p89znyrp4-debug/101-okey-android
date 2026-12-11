package com.okey101.app

import android.content.Context
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.database.DataSnapshot
import com.google.firebase.database.DatabaseError
import com.google.firebase.database.FirebaseDatabase
import com.google.firebase.database.ValueEventListener

data class RoomPlayer(
    var uid: String = "",
    var name: String = "",
    var ready: Boolean = false,
)

data class RoomInfo(
    var code: String = "",
    var hostUid: String = "",
    var status: String = "waiting",
    var players: List<RoomPlayer> = emptyList(),
)

class RoomRepository(context: Context) {
    private val appContext = context.applicationContext
    private val auth by lazy { FirebaseAuth.getInstance() }
    private val rooms by lazy { FirebaseDatabase.getInstance().reference.child("rooms") }

    fun createRoom(name: String, callback: (Result<RoomInfo>) -> Unit) {
        withUser(name) { result ->
            result.onSuccess { (uid, cleanName) ->
                val code = generateSequence { (100000..999999).random().toString() }
                    .first { candidate -> candidate != "000000" }
                val room = RoomInfo(
                    code = code,
                    hostUid = uid,
                    players = listOf(RoomPlayer(uid = uid, name = cleanName)),
                )
                rooms.child(code).setValue(room)
                    .addOnSuccessListener { callback(Result.success(room)) }
                    .addOnFailureListener { callback(Result.failure(it)) }
            }.onFailure { callback(Result.failure(it)) }
        }
    }

    fun joinRoom(code: String, name: String, callback: (Result<RoomInfo>) -> Unit) {
        val normalizedCode = code.filter(Char::isDigit)
        if (normalizedCode.length != 6) {
            callback(Result.failure(IllegalArgumentException("Oda kodu 6 haneli olmalı.")))
            return
        }
        withUser(name) { result ->
            result.onSuccess { (uid, cleanName) ->
                val roomRef = rooms.child(normalizedCode)
                roomRef.get()
                    .addOnSuccessListener { snapshot ->
                        val room = snapshot.getValue(RoomInfo::class.java)
                        when {
                            room == null -> callback(Result.failure(IllegalArgumentException("Bu oda bulunamadı.")))
                            room.status != "waiting" -> callback(Result.failure(IllegalStateException("Bu oda artık yeni oyuncu almıyor.")))
                            room.players.size >= 4 -> callback(Result.failure(IllegalStateException("Oda dolu; en fazla 4 kişi oynayabilir.")))
                            room.players.any { it.uid == uid } -> callback(Result.success(room))
                            else -> {
                                val updated = room.copy(players = room.players + RoomPlayer(uid, cleanName))
                                roomRef.setValue(updated)
                                    .addOnSuccessListener { callback(Result.success(updated)) }
                                    .addOnFailureListener { callback(Result.failure(it)) }
                            }
                        }
                    }
                    .addOnFailureListener { callback(Result.failure(it)) }
            }.onFailure { callback(Result.failure(it)) }
        }
    }

    fun observeRoom(code: String, onRoomChanged: (RoomInfo?) -> Unit): AutoCloseable {
        val reference = rooms.child(code)
        val listener = object : ValueEventListener {
            override fun onDataChange(snapshot: DataSnapshot) {
                onRoomChanged(snapshot.getValue(RoomInfo::class.java))
            }

            override fun onCancelled(error: DatabaseError) {
                onRoomChanged(null)
            }
        }
        reference.addValueEventListener(listener)
        return AutoCloseable { reference.removeEventListener(listener) }
    }

    fun setReady(code: String, playerUid: String, ready: Boolean, callback: (Result<Unit>) -> Unit) {
        val reference = rooms.child(code)
        reference.get()
            .addOnSuccessListener { snapshot ->
                val room = snapshot.getValue(RoomInfo::class.java)
                val player = room?.players?.firstOrNull { it.uid == playerUid }
                if (room == null || player == null) {
                    callback(Result.failure(IllegalStateException("Oyuncu bu odada değil.")))
                    return@addOnSuccessListener
                }
                val updated = room.copy(
                    players = room.players.map {
                        if (it.uid == playerUid) it.copy(ready = ready) else it
                    },
                )
                reference.setValue(updated)
                    .addOnSuccessListener { callback(Result.success(Unit)) }
                    .addOnFailureListener { callback(Result.failure(it)) }
            }
            .addOnFailureListener { callback(Result.failure(it)) }
    }

    fun startRoom(code: String, playerUid: String, callback: (Result<Unit>) -> Unit) {
        val reference = rooms.child(code)
        reference.get()
            .addOnSuccessListener { snapshot ->
                val room = snapshot.getValue(RoomInfo::class.java)
                when {
                    room == null -> callback(Result.failure(IllegalStateException("Oda bulunamadı.")))
                    room.hostUid != playerUid -> callback(Result.failure(IllegalStateException("Oyunu yalnızca oda sahibi başlatabilir.")))
                    room.players.size < 2 -> callback(Result.failure(IllegalStateException("Başlamak için en az 2 oyuncu gerekli.")))
                    else -> reference.setValue(room.copy(status = "playing"))
                        .addOnSuccessListener { callback(Result.success(Unit)) }
                        .addOnFailureListener { callback(Result.failure(it)) }
                }
            }
            .addOnFailureListener { callback(Result.failure(it)) }
    }

    fun currentUid(): String? = auth.currentUser?.uid

    private fun withUser(name: String, callback: (Result<Pair<String, String>>) -> Unit) {
        val cleanName = name.trim().take(18)
        if (cleanName.isBlank()) {
            callback(Result.failure(IllegalArgumentException("Önce adını yaz.")))
            return
        }
        if (FirebaseApp.getApps(appContext).isEmpty()) {
            callback(Result.failure(IllegalStateException("Çevrim içi odalar için Firebase kurulumu gerekli. README'deki adımları tamamla.")))
            return
        }

        val currentUser = auth.currentUser
        if (currentUser != null) {
            callback(Result.success(currentUser.uid to cleanName))
            return
        }
        auth.signInAnonymously()
            .addOnSuccessListener { result ->
                val uid = result.user?.uid
                if (uid == null) callback(Result.failure(IllegalStateException("Anonim giriş tamamlanamadı.")))
                else callback(Result.success(uid to cleanName))
            }
            .addOnFailureListener { callback(Result.failure(it)) }
    }
}
