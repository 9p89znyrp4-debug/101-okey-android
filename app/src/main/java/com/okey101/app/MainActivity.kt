package com.okey101.app

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.safeDrawingPadding

private val Felt = Color(0xFF073B32)
private val FeltLight = Color(0xFF0D5144)
private val Gold = Color(0xFFF0C56B)
private val Ink = Color(0xFF16221F)
private val Muted = Color(0xFFB4C7BF)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), color = Felt) {
                    OkeyApp(intent.getStringExtra("playerName").orEmpty())
                }
            }
        }
    }
}

private sealed interface Screen {
    data object Home : Screen
    data class Lobby(val code: String) : Screen
    data object Table : Screen
}

@Composable
private fun OkeyApp(initialName: String) {
    val context = LocalContext.current
    val repository = remember { RoomRepository(context) }
    var screen by remember { mutableStateOf<Screen>(Screen.Home) }
    var playerName by remember { mutableStateOf(initialName) }
    var roomCode by remember { mutableStateOf("") }
    var room by remember { mutableStateOf<RoomInfo?>(null) }
    var game by remember { mutableStateOf<GameState?>(null) }
    var selectedTileId by remember { mutableStateOf<Int?>(null) }
    var message by remember { mutableStateOf<String?>(null) }

    BackHandler(enabled = screen !is Screen.Home) {
        screen = if (screen is Screen.Table && room != null) Screen.Lobby(requireNotNull(room).code) else Screen.Home
        message = null
    }
    when (val current = screen) {
        Screen.Home -> HomeScreen(
            name = playerName,
            onNameChange = { playerName = it },
            code = roomCode,
            onCodeChange = { roomCode = it.filter(Char::isDigit).take(6) },
            onCreateRoom = {
                repository.createRoom(playerName) { result ->
                    result.onSuccess {
                        room = it
                        screen = Screen.Lobby(it.code)
                        message = null
                    }.onFailure { message = it.localizedMessage ?: "Oda açılamadı." }
                }
            },
            onJoinRoom = {
                repository.joinRoom(roomCode, playerName) { result ->
                    result.onSuccess {
                        room = it
                        screen = Screen.Lobby(it.code)
                        message = null
                    }.onFailure { message = it.localizedMessage ?: "Odaya katılınamadı." }
                }
            },
            onPractice = { (context as? android.app.Activity)?.finish() },
            message = message,
        )
        is Screen.Lobby -> {
            DisposableEffect(current.code) {
                val subscription = repository.observeRoom(current.code) { updated ->
                    room = updated
                    if (updated?.status == "playing") {
                        message = "Oda hazır. Canlı oyun için Firebase oyun senkronizasyonunu yapılandır."
                    }
                }
                onDispose { subscription.close() }
            }
            LobbyScreen(
                room = room,
                currentUid = repository.currentUid(),
                message = message,
                onBack = { screen = Screen.Home; message = null },
                onShare = {
                    val send = Intent(Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(Intent.EXTRA_TEXT, "101 Okey odama katıl! Oda kodu: ${current.code}")
                    }
                    context.startActivity(Intent.createChooser(send, "Oda davetini paylaş"))
                },
                onReady = { ready ->
                    val uid = repository.currentUid()
                    if (uid == null) message = "Oyuncu oturumu bulunamadı."
                    else repository.setReady(current.code, uid, ready) { result ->
                        result.onFailure { message = it.localizedMessage ?: "Hazır durumu güncellenemedi." }
                    }
                },
                onStart = {
                    val uid = repository.currentUid()
                    if (uid == null) message = "Oyuncu oturumu bulunamadı."
                    else repository.startRoom(current.code, uid) { result ->
                        result.onSuccess { message = "Oda başlatıldı. Çevrim içi tur senkronizasyonu henüz etkin değil." }
                            .onFailure { message = it.localizedMessage ?: "Oyun başlatılamadı." }
                    }
                },
                onPractice = {
                    val uid = repository.currentUid()
                    val players = room?.players.orEmpty()
                    val ownPlayer = players.firstOrNull { it.uid == uid }
                    val gamePlayers = buildList {
                        add(Player(uid ?: "local-you", ownPlayer?.name ?: playerName.ifBlank { "Sen" }))
                        players.filterNot { it.uid == uid }.forEachIndexed { index, player ->
                            add(Player(player.uid.ifBlank { "p$index" }, player.name.ifBlank { "Oyuncu ${index + 2}" }))
                        }
                        if (size < 2) add(Player("practice-bot", "Masa arkadaşı"))
                    }.take(4)
                    game = GameEngine.newGame(gamePlayers)
                    screen = Screen.Table
                    message = null
                },
            )
        }
        Screen.Table -> {
            val currentGame = game
            if (currentGame == null) {
                TextButton(onClick = { screen = Screen.Home }) {
                    Text("Ana sayfaya dön", color = Color.White)
                }
            } else {
                val tableGame = requireNotNull(currentGame)
                GameTableScreen(
                    game = tableGame,
                    selectedTileId = selectedTileId,
                    message = message,
                    onSelectTile = { selectedTileId = it },
                    onDrawStock = {
                        val updated = GameEngine.drawFromStock(tableGame, tableGame.players.first().id)
                        if (updated == null) message = "Taş çekme sırası sende değil veya taş kalmadı."
                        else { game = updated; message = "Taş çektin. Elinden bir taşı seçip at." }
                    },
                    onDrawDiscard = {
                        val updated = GameEngine.drawFromDiscard(tableGame, tableGame.players.first().id)
                        if (updated == null) message = "Açık taş alınamıyor."
                        else { game = updated; message = "Yerden taşı aldın. Bir taş at." }
                    },
                    onDiscard = {
                        val tileId = selectedTileId
                        val updated = if (tileId == null) null else GameEngine.discard(
                            tableGame,
                            tableGame.players.first().id,
                            tileId,
                        )
                        if (updated == null) message = "Önce elinden atacağın taşı seç."
                        else {
                            var progressed: GameState = updated
                            var turns = 0
                            while (progressed.currentPlayer != 0 && turns < progressed.players.size && progressed.stock.isNotEmpty()) {
                                val botId = progressed.players[progressed.currentPlayer].id
                                val drawn = GameEngine.drawFromStock(progressed, botId) ?: break
                                progressed = GameEngine.discard(
                                    drawn,
                                    botId,
                                    drawn.hands.getValue(botId).random().id,
                                ) ?: break
                                turns++
                            }
                            game = progressed
                            selectedTileId = null
                            message = "Taş atıldı. Sıra yeniden sende."
                        }
                    },
                    onBack = { screen = Screen.Home; message = null },
                )
            }
        }
    }
}

@Composable
private fun HomeScreen(
    name: String,
    onNameChange: (String) -> Unit,
    code: String,
    onCodeChange: (String) -> Unit,
    onCreateRoom: () -> Unit,
    onJoinRoom: () -> Unit,
    onPractice: () -> Unit,
    message: String?,
) {
    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Spacer(Modifier.height(42.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            TileFace("1", TileColor.RED, false)
            TileFace("0", TileColor.BLUE, false)
            TileFace("1", TileColor.YELLOW, false)
        }
        Spacer(Modifier.height(17.dp))
        Text("OKEY Furkan", color = Color.White, fontSize = 31.sp, fontWeight = FontWeight.Black, letterSpacing = 2.sp)
        Text("Arkadaş odaları · Davet ve hazırlık", color = Muted, fontSize = 15.sp)
        Spacer(Modifier.height(28.dp))

        Card(
            colors = CardDefaults.cardColors(containerColor = FeltLight),
            shape = RoundedCornerShape(24.dp),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(13.dp)) {
                Text("ARKADAŞ LOBİSİ", color = Gold, fontWeight = FontWeight.Bold, fontSize = 13.sp, letterSpacing = 1.5.sp)
                OutlinedTextField(
                    value = name,
                    onValueChange = onNameChange,
                    modifier = Modifier.fillMaxWidth(),
                    label = { Text("Oyuncu adın", color = Muted) },
                    singleLine = true,
                    colors = fieldColors(),
                )
                Button(
                    onClick = onCreateRoom,
                    modifier = Modifier.fillMaxWidth().height(52.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Gold, contentColor = Ink),
                    shape = RoundedCornerShape(15.dp),
                ) {
                    Text("＋   Yeni arkadaş odası oluştur", fontWeight = FontWeight.Bold)
                }
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = code,
                        onValueChange = onCodeChange,
                        modifier = Modifier.weight(1f),
                        label = { Text("6 haneli oda kodu", color = Muted) },
                        singleLine = true,
                        colors = fieldColors(),
                    )
                    Button(
                        onClick = onJoinRoom,
                        enabled = code.length == 6,
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFDCF4E5), contentColor = Ink),
                        shape = RoundedCornerShape(14.dp),
                    ) { Text("Katıl", fontWeight = FontWeight.Bold) }
                }
            }
        }

        Spacer(Modifier.height(16.dp))
        TextButton(onClick = onPractice) {
            Text("←  Botlu masaya dön", color = Color.White, fontWeight = FontWeight.SemiBold)
        }

        if (!message.isNullOrBlank()) {
            InfoBanner(message)
            Spacer(Modifier.height(12.dp))
        }

        Spacer(Modifier.height(12.dp))
        Card(
            colors = CardDefaults.cardColors(containerColor = Color(0xFF0A302A)),
            shape = RoundedCornerShape(20.dp),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(11.dp)) {
                Text("ODA NASIL ÇALIŞIR?", color = Gold, fontSize = 12.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.3.sp)
                RuleRow("01", "Oda oluştur ve altı haneli kodu arkadaşlarınla paylaş.")
                RuleRow("02", "Odaya en çok dört kişi katılabilir.")
                RuleRow("03", "Hazır durumu paylaşılır. Canlı taş ve sıra aktarımı bu sürümde yok.")
            }
        }
        Spacer(Modifier.height(24.dp))
    }
}

@Composable
private fun LobbyScreen(
    room: RoomInfo?,
    currentUid: String?,
    message: String?,
    onBack: () -> Unit,
    onShare: () -> Unit,
    onReady: (Boolean) -> Unit,
    onStart: () -> Unit,
    onPractice: () -> Unit,
) {
    val isHost = room?.hostUid == currentUid
    val me = room?.players?.firstOrNull { it.uid == currentUid }
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(22.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        TextButton(onClick = onBack) { Text("←  Ana sayfa", color = Muted) }
        Text("ARKADAŞ ODASI", color = Gold, fontSize = 12.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.5.sp)
        Text(room?.code ?: "------", color = Color.White, fontSize = 38.sp, fontWeight = FontWeight.Black, letterSpacing = 5.sp)
        Text("Bu kodu arkadaşlarına gönder.", color = Muted)
        Button(
            onClick = onShare,
            colors = ButtonDefaults.buttonColors(containerColor = Gold, contentColor = Ink),
            shape = RoundedCornerShape(14.dp),
        ) { Text("Davet kodunu paylaş", fontWeight = FontWeight.Bold) }

        Card(colors = CardDefaults.cardColors(containerColor = FeltLight), shape = RoundedCornerShape(20.dp)) {
            Column(Modifier.fillMaxWidth().padding(18.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                Text("OYUNCULAR  ·  ${room?.players?.size ?: 0}/4", color = Gold, fontWeight = FontWeight.Bold)
                room?.players.orEmpty().forEachIndexed { index, player ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            Modifier.size(36.dp).background(Color(0xFF154D41), CircleShape),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(player.name.firstOrNull()?.uppercase() ?: "?", color = Color.White, fontWeight = FontWeight.Bold)
                        }
                        Spacer(Modifier.width(10.dp))
                        Column(Modifier.weight(1f)) {
                            Text(player.name, color = Color.White, fontWeight = FontWeight.SemiBold)
                            Text(
                                when {
                                    player.uid == room?.hostUid -> "Oda sahibi"
                                    player.ready -> "Hazır"
                                    else -> "Bekliyor"
                                },
                                color = Muted,
                                fontSize = 12.sp,
                            )
                        }
                        Text(if (index == 0) "♛" else if (player.ready) "✓" else "●", color = Gold)
                    }
                }
                repeat((4 - (room?.players?.size ?: 0)).coerceAtLeast(0)) { index ->
                    Text("＋  Oyuncu ${(room?.players?.size ?: 0) + index + 1} bekleniyor", color = Muted.copy(alpha = 0.7f))
                }
            }
        }
        if (isHost) {
            Button(
                onClick = onStart,
                enabled = (room?.players?.size ?: 0) >= 2,
                modifier = Modifier.fillMaxWidth().height(52.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Gold, contentColor = Ink),
                shape = RoundedCornerShape(14.dp),
            ) { Text("Odayı başlat", fontWeight = FontWeight.Bold) }
        } else {
            Button(
                onClick = { onReady(me?.ready != true) },
                modifier = Modifier.fillMaxWidth().height(52.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFDCF4E5), contentColor = Ink),
                shape = RoundedCornerShape(14.dp),
            ) { Text(if (me?.ready == true) "Hazır durumunu kaldır" else "Hazırım", fontWeight = FontWeight.Bold) }
        }
        TextButton(onClick = onPractice, modifier = Modifier.align(Alignment.CenterHorizontally)) {
            Text("Eski masayı yerel olarak dene", color = Color.White)
        }
        if (!message.isNullOrBlank()) InfoBanner(message)
    }
}

@Composable
private fun GameTableScreen(
    game: GameState,
    selectedTileId: Int?,
    message: String?,
    onSelectTile: (Int) -> Unit,
    onDrawStock: () -> Unit,
    onDrawDiscard: () -> Unit,
    onDiscard: () -> Unit,
    onBack: () -> Unit,
) {
    val player = game.players.first()
    val hand = game.hands[player.id].orEmpty().sortedWith(compareBy<Tile> { it.color.ordinal }.thenBy { it.number })
    Column(
        Modifier.fillMaxSize().background(Felt).padding(horizontal = 15.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            TextButton(onClick = onBack) { Text("✕", color = Muted, fontSize = 20.sp) }
            Text("OKEY Furkan", color = Color.White, fontWeight = FontWeight.Bold, letterSpacing = 1.5.sp)
            Spacer(Modifier.weight(1f))
            Text("EL 1  ·  00:48", color = Gold, fontSize = 12.sp, fontWeight = FontWeight.Bold)
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
            game.players.drop(1).forEach { opponent ->
                PlayerBadge(opponent.name, game.hands[opponent.id]?.size ?: 0, opponent.score)
            }
        }
        Card(
            modifier = Modifier.fillMaxWidth().weight(1f),
            colors = CardDefaults.cardColors(containerColor = FeltLight),
            shape = RoundedCornerShape(28.dp),
        ) {
            Column(
                Modifier.fillMaxSize().padding(12.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.SpaceEvenly,
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(7.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("GÖSTERGE", color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    TileFace(game.indicator.number.toString(), game.indicator.color, false)
                    Text("OKEY", color = Gold, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    TileFace(game.okey.number.toString(), game.okey.color, false)
                }
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Box(
                            Modifier.size(56.dp, 76.dp).background(Color(0xFF123B66), RoundedCornerShape(9.dp))
                                .clickable(onClick = onDrawStock),
                            contentAlignment = Alignment.Center,
                        ) { Text("✦", color = Color.White, fontSize = 24.sp) }
                        Text("ORTA  ${game.stock.size}", color = Muted, fontSize = 10.sp)
                    }
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        val lastDiscard = game.discard.lastOrNull()
                        if (lastDiscard == null) {
                            Box(Modifier.size(56.dp, 76.dp).background(Color(0x33444444), RoundedCornerShape(9.dp)))
                        } else {
                            TileFace(lastDiscard.number.toString(), lastDiscard.color, lastDiscard.wild, Modifier.clickable(onClick = onDrawDiscard))
                        }
                        Text("ATILAN", color = Muted, fontSize = 10.sp)
                    }
                }
                Text("Sıra: ${game.players[game.currentPlayer].name}", color = Gold, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            }
        }
        if (!message.isNullOrBlank()) Text(message, color = Gold, fontSize = 12.sp)
        Text("ELİN  ·  ${hand.size} TAŞ", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
        Row(
            Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            hand.forEach { tile ->
                TileFace(
                    tile.number.toString(),
                    tile.color,
                    tile.wild,
                    modifier = Modifier.clickable { onSelectTile(tile.id) },
                    selected = selectedTileId == tile.id,
                )
            }
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(
                onClick = onDrawStock,
                modifier = Modifier.weight(1f),
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFDCF4E5), contentColor = Ink),
                shape = RoundedCornerShape(12.dp),
            ) { Text("Taş çek") }
            Button(
                onClick = onDiscard,
                modifier = Modifier.weight(1f),
                colors = ButtonDefaults.buttonColors(containerColor = Gold, contentColor = Ink),
                shape = RoundedCornerShape(12.dp),
            ) { Text("Taş at") }
        }
    }
}

@Composable
private fun PlayerBadge(name: String, tileCount: Int, score: Int) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Box(
            Modifier.size(38.dp).background(Color(0xFF154D41), CircleShape),
            contentAlignment = Alignment.Center,
        ) { Text(name.firstOrNull()?.uppercase() ?: "?", color = Color.White, fontWeight = FontWeight.Bold) }
        Text(name, color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
        Text("$tileCount taş · $score puan", color = Muted, fontSize = 9.sp)
    }
}

@Composable
private fun TileFace(
    label: String,
    color: TileColor,
    wild: Boolean,
    modifier: Modifier = Modifier,
    selected: Boolean = false,
) {
    Card(
        modifier = modifier
            .size(43.dp, 62.dp)
            .then(if (selected) Modifier.padding(bottom = 5.dp) else Modifier),
        shape = RoundedCornerShape(7.dp),
        colors = CardDefaults.cardColors(containerColor = if (selected) Color(0xFFFFF3CC) else Color(0xFFFFFDF7)),
        elevation = CardDefaults.cardElevation(defaultElevation = if (selected) 8.dp else 3.dp),
    ) {
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Text(
                if (wild) "★" else label,
                color = if (wild) Gold else Color(color.hex),
                fontSize = if (wild) 22.sp else 25.sp,
                fontWeight = FontWeight.Black,
            )
        }
    }
}

@Composable
private fun RuleRow(number: String, text: String) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Text(number, color = Gold, fontWeight = FontWeight.Bold, fontSize = 12.sp)
        Text(text, color = Color.White, fontSize = 13.sp)
    }
}

@Composable
private fun InfoBanner(text: String) {
    Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF5A3524)), shape = RoundedCornerShape(14.dp)) {
        Text(text, Modifier.fillMaxWidth().padding(14.dp), color = Color.White, fontSize = 13.sp)
    }
}

@Composable
private fun fieldColors() = OutlinedTextFieldDefaults.colors(
    focusedTextColor = Color.White,
    unfocusedTextColor = Color.White,
    focusedBorderColor = Gold,
    unfocusedBorderColor = Muted.copy(alpha = 0.5f),
    cursorColor = Gold,
)
