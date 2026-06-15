import { createSlice } from '@reduxjs/toolkit';
import { User } from '../types/user.type';

const userSlice = createSlice({
    name: 'user',
    initialState: {
        user: null as User | null,
    },
    reducers: {
        setUser: (state, action) => {
            state.user = action.payload;
        },
        clearUser: (state) => {
            state.user = null;
        }
    }
})

export const { setUser, clearUser } = userSlice.actions;

export default userSlice.reducer;