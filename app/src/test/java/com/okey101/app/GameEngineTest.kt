package com.okey101.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.random.Random

class GameEngineTest {
    @Test
    fun dealsTwentyTwoTilesToStartingPlayerAndTwentyOneToOthers() {
        val players = listOf(Player("a", "Ada"), Player("b", "Ece"), Player("c", "Can"))
        val game = GameEngine.newGame(players, Random(5))

        assertEquals(22, game.hands.getValue("a").size)
        assertEquals(21, game.hands.getValue("b").size)
        assertEquals(21, game.hands.getValue("c").size)
        assertEquals(40, game.stock.size)
        assertEquals(1, game.discard.size)
        val allTiles = game.hands.values.flatten() + game.stock + game.discard + game.indicator
        assertEquals(106, allTiles.size)
        assertEquals(106, allTiles.map { it.id }.distinct().size)
        assertEquals(2, allTiles.count { it.wild })
    }

    @Test
    fun validatesGroupsRunsAndJokerCompletion() {
        assertTrue(GameEngine.isValidMeld(listOf(
            tile(8, TileColor.RED), tile(8, TileColor.BLUE), tile(8, TileColor.BLACK),
        )))
        assertTrue(GameEngine.isValidMeld(listOf(
            tile(5, TileColor.YELLOW), tile(6, TileColor.YELLOW), tile(0, wild = true),
        )))
        assertFalse(GameEngine.isValidMeld(listOf(
            tile(5, TileColor.RED), tile(7, TileColor.RED), tile(8, TileColor.RED),
        )))
    }

    @Test
    fun onlyCurrentPlayerCanDrawAndDiscard() {
        val game = GameEngine.newGame(listOf(Player("a", "Ada"), Player("b", "Ece")), Random(7))
        assertNotNull(GameEngine.discard(game, "a", game.hands.getValue("a").first().id))
        assertNull(GameEngine.drawFromStock(game, "a"))

        val next = game.copy(
            currentPlayer = 1,
            hasDrawn = false,
        )
        assertNull(GameEngine.drawFromStock(next, "a"))
        val drawn = GameEngine.drawFromStock(next, "b")!!
        val discarded = GameEngine.discard(drawn, "b", drawn.hands.getValue("b").last().id)
        assertNotNull(discarded)
        assertEquals(0, discarded?.currentPlayer)
        assertNull(GameEngine.discard(next, "b", Int.MIN_VALUE))
    }

    @Test
    fun openingRequiresValidMeldsWorthAtLeastOneHundredAndOne() {
        val game = GameEngine.newGame(listOf(Player("a", "Ada"), Player("b", "Ece")), Random(9))
        val run = (1..13).map { Tile(id = 100 + it, color = TileColor.BLUE, number = it) }
        val group = TileColor.entries.mapIndexed { index, color ->
            Tile(id = 200 + index, color = color, number = 3)
        }
        val selected = run + group
        val state = game.copy(hands = game.hands + ("a" to selected + game.hands.getValue("a")))

        assertNotNull(GameEngine.openMelds(state, "a", listOf(Meld(run), Meld(group))))

        val shortRun = (1..12).map { Tile(id = 300 + it, color = TileColor.BLUE, number = it) }
        val lowGroup = TileColor.entries.mapIndexed { index, color ->
            Tile(id = 400 + index, color = color, number = 5)
        }
        val lowSelected = shortRun + lowGroup
        val lowState = game.copy(hands = game.hands + ("a" to lowSelected + game.hands.getValue("a")))
        assertNull(GameEngine.openMelds(lowState, "a", listOf(Meld(shortRun), Meld(lowGroup))))
    }

    private fun tile(number: Int, color: TileColor = TileColor.RED, wild: Boolean = false) =
        Tile(id = number + color.ordinal * 20, color = color, number = number, wild = wild)
}
