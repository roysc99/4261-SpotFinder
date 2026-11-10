import { Router } from 'express';
import { getMyFriends, sendFriendRequest, acceptFriendRequest, removeFriendConnection, searchFriendAccounts, getFriendsFeed, getFriendRatedPlaces } from './friends.controller.js';

const router = Router();
router.get('/me/friends', getMyFriends);
router.get('/me/friends/feed', getFriendsFeed);
router.get('/me/friends/places', getFriendRatedPlaces);
router.get('/me/friends/search', searchFriendAccounts);
router.post('/me/friend-requests', sendFriendRequest);
router.post('/me/friend-requests/:userId/accept', acceptFriendRequest);
router.delete('/me/friends/:userId', removeFriendConnection);

export default router;
