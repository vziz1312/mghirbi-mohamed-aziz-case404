package com.case404.api.controller;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** redHerring over HTTP, on the list and on the single item. See HintsAndHerringHttpSetup. */
class RedHerringEndpointsTest extends HintsAndHerringHttpSetup {

    private static final String LIST_URL = "/api/evidence?caseId=5";
    private static final String ITEM_URL = "/api/evidence/10";

    private void assertVisibleTo(String user) throws Exception {
        mvc.perform(as(user, get(LIST_URL)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].redHerring").value(true))
                .andExpect(jsonPath("$[1].redHerring").value(false));
        mvc.perform(as(user, get(ITEM_URL)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.redHerring").value(true));
    }

    private void assertHiddenFrom(String user) throws Exception {
        for (String url : new String[] {LIST_URL, ITEM_URL}) {
            mvc.perform(as(user, get(url)))
                    .andExpect(status().isOk())
                    .andExpect(result -> {
                        String body = result.getResponse().getContentAsString();
                        // absent, not false: the field name itself must not be there
                        assertTrue(!body.contains("redHerring"), url + " shows it: " + body);
                    });
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"alice", "root"})   // the owner, then an ADMIN
    void visible_toTheOwnerAndAnAdmin(String user) throws Exception {
        assertVisibleTo(user);
    }

    @ParameterizedTest
    @CsvSource(value = {"null", "bob"}, nullValues = "null")   // anonymous, then a player
    void hidden_fromAnonymousAndFromAPlayerWhoHasNotSolved(String user) throws Exception {
        assertHiddenFrom(user);
    }

    @Test
    void hidden_fromAPlayerBefore_andVisibleAfterSolving() throws Exception {
        assertHiddenFrom("bob");

        solvedByBob.add(5L);

        assertVisibleTo("bob");
    }

    @Test
    void editingWithoutRedHerring_keepsTheCurrentValue() throws Exception {
        String withoutTheField = "{\"caseId\":5,\"code\":\"E01\",\"name\":\"Renamed\"}";

        mvc.perform(as("alice", json(put(ITEM_URL), withoutTheField)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Renamed"))
                .andExpect(jsonPath("$.redHerring").value(true));
        mvc.perform(as("alice", get(ITEM_URL))).andExpect(jsonPath("$.redHerring").value(true));
    }

    @Test
    void editingWithFalse_clearsIt() throws Exception {
        String clear = "{\"caseId\":5,\"code\":\"E01\",\"name\":\"Item\",\"redHerring\":false}";

        mvc.perform(as("alice", json(put(ITEM_URL), clear))).andExpect(status().isOk());

        mvc.perform(as("alice", get(ITEM_URL))).andExpect(jsonPath("$.redHerring").value(false));
    }
}
