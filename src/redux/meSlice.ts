import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { getMe } from "../api/models";
import type { MeInfo } from "../types/api";

interface MeState {
  me: MeInfo | null;
  loaded: boolean;
  loading: boolean;
}

const initialState: MeState = {
  me: null,
  loaded: false,
  loading: false,
};

export const loadMe = createAsyncThunk<MeInfo, void>("me/load", async () => getMe());

const meSlice = createSlice({
  name: "me",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadMe.pending, (state) => {
        state.loading = true;
      })
      .addCase(loadMe.fulfilled, (state, action) => {
        state.loading = false;
        state.loaded = true;
        state.me = action.payload;
      })
      .addCase(loadMe.rejected, (state) => {
        state.loading = false;
        state.loaded = true;
        state.me = null;
      });
  },
});

export default meSlice.reducer;
