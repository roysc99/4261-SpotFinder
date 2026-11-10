import { db } from '../../config/firebase.js';
import { createUsersService } from '../users/users.service.js';
import { createFriendsService } from './friends.service.js';
import { createFriendsFeedService } from './friends.feed.service.js';
import { createFriendsMapService } from './friends.map.service.js';

const friends = createFriendsService(db, createUsersService(db));
const feed = createFriendsFeedService(db);
const map = createFriendsMapService(db);

export async function getFriendRatedPlaces(req, res) {
  res.json({ data: await map.listRatedPlaces(req.user.uid) });
}

export async function getFriendsFeed(req, res) {
  res.json({ data: await feed.getFeed(req.user.uid) });
}

export async function searchFriendAccounts(req, res) {
  res.json({ data: await friends.searchUsers(req.user.uid, req.query.username) });
}

export async function getMyFriends(req, res) {
  res.json({ data: await friends.listFriends(req.user.uid) });
}

export async function sendFriendRequest(req, res) {
  await friends.sendRequest(req.user, req.body);
  res.status(201).json({ data: null });
}

export async function acceptFriendRequest(req, res) {
  await friends.acceptRequest(req.user.uid, req.params.userId);
  res.json({ data: null });
}

export async function removeFriendConnection(req, res) {
  await friends.removeConnection(req.user.uid, req.params.userId);
  res.json({ data: null });
}

