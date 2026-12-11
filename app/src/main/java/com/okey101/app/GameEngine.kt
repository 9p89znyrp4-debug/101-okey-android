package com.okey101.app

import kotlin.random.Random

enum class TileColor(val label: String, val hex: Long) {
    RED("Kırmızı", 0xFFE5484D),
    BLUE("Mavi", 0xFF378ADD),
    BLACK("Siyah", 0xFF30343B),
    YELLOW("Sarı", 0xFFE7A52B),
}

data class Tile(
    val id: Int = 0,
    val color: TileColor = TileColor.RED,
    val number: Int = 1,
    val wild: Boolean = false,
)

data class Meld(val tiles: List<Tile>)

data class Player(val id: String, val name: String, val score: Int = 0)

data class GameState(
    val players: List<Player>,
    val hands: Map<String, List<Tile>>,
    val stock: List<Tile>,
    val discard: List<Tile>,
    val indicator: Tile,
    val okey: Tile,
    val currentPlayer: Int = 0,
    val openedPlayers: Set<String> = emptySet(),
    val tableMelds: Map<String, List<Meld>> = emptyMap(),
    val pickedFromDiscard: Boolean = false,
    val hasDrawn: Boolean = true,
)

object GameEngine {
    private val colors = TileColor.entries

    fun newGame(players: List<Player>, random: Random = Random.Default): GameState {
        require(players.size in 2..4) { "Oyun 2-4 oyuncuyla oynanabilir." }
        require(players.map { it.id }.distinct().size == players.size) { "Oyuncu kimlikleri benzersiz olmalı." }
        val tiles = buildList {
            colors.forEach { color ->
                repeat(2) {
                    (1..13).forEach { number ->
                        add(Tile(id = size, color = color, number = number))
                    }
                }
            }
            repeat(2) { add(Tile(id = size, wild = true)) }
        }.shuffled(random)

        val fakeJokerIds = tiles.filter { it.wild }.map { it.id }.toSet()
        val indicatorIndex = tiles.indexOfFirst { it.id !in fakeJokerIds }
        val indicator = tiles[indicatorIndex]
        val okey = indicator.copy(number = if (indicator.number == 13) 1 else indicator.number + 1)
        val markedTiles = tiles.map { tile ->
            when {
                tile.id in fakeJokerIds -> tile.copy(color = okey.color, number = okey.number, wild = false)
                tile.color == okey.color && tile.number == okey.number -> tile.copy(wild = true)
                else -> tile
            }
        }
        val remaining = markedTiles.toMutableList().apply { removeAt(indicatorIndex) }
        val hands = players.associate { it.id to emptyList<Tile>() }.toMutableMap()
        players.forEachIndexed { index, player ->
            val count = if (index == 0) 22 else 21
            hands[player.id] = remaining.take(count)
            repeat(count) { remaining.removeAt(0) }
        }

        return GameState(
            players = players,
            hands = hands,
            stock = remaining.drop(1),
            discard = listOf(remaining.first()),
            indicator = indicator,
            okey = okey,
        )
    }

    fun drawFromStock(state: GameState, playerId: String): GameState? {
        if (!isPlayersTurn(state, playerId) || state.hasDrawn || state.stock.isEmpty()) return null
        val hands = state.hands.toMutableMap()
        hands[playerId] = hands.getValue(playerId) + state.stock.last()
        return state.copy(stock = state.stock.dropLast(1), hands = hands, hasDrawn = true)
    }

    fun drawFromDiscard(state: GameState, playerId: String): GameState? {
        if (!isPlayersTurn(state, playerId) || state.hasDrawn || state.discard.isEmpty()) return null
        val hands = state.hands.toMutableMap()
        hands[playerId] = hands.getValue(playerId) + state.discard.last()
        return state.copy(
            discard = state.discard.dropLast(1),
            hands = hands,
            pickedFromDiscard = true,
            hasDrawn = true,
        )
    }

    fun discard(state: GameState, playerId: String, tileId: Int): GameState? {
        if (!isPlayersTurn(state, playerId) || !state.hasDrawn) return null
        val hand = state.hands[playerId] ?: return null
        val tile = hand.firstOrNull { it.id == tileId } ?: return null
        if (hand.size <= 1) return null

        val hands = state.hands.toMutableMap()
        hands[playerId] = hand.filterNot { it.id == tileId }
        return state.copy(
            hands = hands,
            discard = state.discard + tile,
            currentPlayer = (state.currentPlayer + 1) % state.players.size,
            pickedFromDiscard = false,
            hasDrawn = false,
        )
    }

    fun openMelds(state: GameState, playerId: String, melds: List<Meld>): GameState? {
        if (!isPlayersTurn(state, playerId) || !state.hasDrawn || playerId in state.openedPlayers) return null
        if (melds.isEmpty() || melds.any { !isValidMeld(it.tiles) }) return null

        val hand = state.hands[playerId] ?: return null
        val openedTiles = melds.flatMap { it.tiles }
        if (openedTiles.map { it.id }.distinct().size != openedTiles.size) return null
        if (openedTiles.any { tile -> hand.none { it.id == tile.id } }) return null
        if (melds.sumOf { meldPointValue(it.tiles) } < 101) return null

        val hands = state.hands.toMutableMap()
        hands[playerId] = hand.filterNot { tile -> openedTiles.any { it.id == tile.id } }
        val table = state.tableMelds.toMutableMap()
        table[playerId] = melds
        return state.copy(
            hands = hands,
            openedPlayers = state.openedPlayers + playerId,
            tableMelds = table,
        )
    }

    fun isValidMeld(tiles: List<Tile>): Boolean {
        if (tiles.size < 3 || tiles.size > 13) return false
        val wildCount = tiles.count { it.wild }
        val regular = tiles.filterNot { it.wild }
        if (regular.isEmpty()) return false
        return isGroup(regular, wildCount) || isRun(regular, wildCount, tiles.size)
    }

    private fun meldPointValue(tiles: List<Tile>): Int {
        if (!isValidMeld(tiles)) return 0
        val regular = tiles.filterNot { it.wild }
        val groupValue = if (regular.map { it.number }.distinct().size == 1) {
            regular.first().number * tiles.size
        } else 0
        val runValue = (1..(14 - tiles.size))
            .filter { start ->
                val expected = (start until start + tiles.size).toSet()
                regular.map { it.number }.distinct().size == regular.size &&
                    regular.all { it.number in expected }
            }
            .maxOfOrNull { start -> (start until start + tiles.size).sum() } ?: 0
        return maxOf(groupValue, runValue)
    }

    private fun isGroup(tiles: List<Tile>, wildCount: Int): Boolean {
        if (tiles.size + wildCount !in 3..4) return false
        return tiles.map { it.number }.distinct().size == 1 &&
            tiles.map { it.color }.distinct().size == tiles.size
    }

    private fun isRun(tiles: List<Tile>, wildCount: Int, length: Int): Boolean {
        if (tiles.size + wildCount != length) return false
        if (tiles.map { it.color }.distinct().size != 1) return false
        if (tiles.map { it.number }.distinct().size != tiles.size) return false

        return (1..(14 - length)).any { start ->
            val expected = (start until start + length).toSet()
            val actual = tiles.map { it.number }.toSet()
            actual.all { it in expected } && expected.size - actual.size == wildCount
        }
    }

    private fun isPlayersTurn(state: GameState, playerId: String): Boolean =
        state.players.getOrNull(state.currentPlayer)?.id == playerId
}
