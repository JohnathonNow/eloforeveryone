const TOKEN_TTL = 1000/*ms/s*/*60/*s/min*/*60/*min/hr*/*24/*hours*/;

var express = require('express');
var bcrypt = require('bcrypt');
var hash = require('hash.js')
var app = express();
var ObjectId = require('mongodb').ObjectId; // capitalized ObjectId
app.use(express.json()) // replacing body-parser
app.use(function(req, res, next) {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept");
    res.header("Access-Control-Allow-Methods", "POST, GET, OPTIONS, PUT, DELETE");
    next();
});

var MongoClient = require('mongodb').MongoClient;
var url = 'mongodb://127.0.0.1:27017'; // Avoid localhost resolution issue

var gDB;
var gUsers;
var gChallenges;
var gFriends;
var gActivities;
var gClubs;
var gClubMembers;

const client = new MongoClient(url);

// Avoid updating _id fields in mongodb updateOne by extracting it
const _updateOne = (collection, filter, update) => {
    let toSet = {...update};
    delete toSet._id;
    return collection.updateOne(filter, {$set: toSet});
}

async function start() {
    try {
        await client.connect();
        gDB = client.db('john');
        gUsers = gDB.collection('users');
        gChallenges = gDB.collection('challenges');
        gFriends = gDB.collection('friends');
        gActivities = gDB.collection('activities');
        gClubs = gDB.collection('clubs');
        gClubMembers = gDB.collection('clubmembers');
        app.listen(3111, () => {
            console.log('Backend listening on 3111');
        });
    } catch(err) {
        console.error(err);
        process.exit();
    }
}
start();

function verify(user, token) {
    let nuser = user.toLowerCase();
    gUsers.findOne({'userl': user.toLowerCase(), 'token': token},
        function(_bad, _good){
            if (_bad || !_good) {
                // res not in scope, removing this unused function as it's broken anyway.
                // res.json({'status': false});
                return;
            }
        });
}

function doClubElo(d) {
    gClubMembers.findOne({
                   'activity': d.activity,
                   'user': d.user}).then(user => {
        if (user) {
            console.log(user);
            gClubMembers.findOne({
                           'activity': d.activity,
                           'user': d.foe}).then(foe => {
        if (foe && user.club != foe.club) {
        gClubs.findOne({'name': user.club}).then(userc => {
            if (userc) {
                gClubs.findOne({'name': foe.club}).then(foec => {
                if (foec) {
                    console.log(foec);
                    console.log(userc);
                    if (Math.abs(userc.score - foec.score) <= 400) {
                        var Quser = Math.pow(10, userc.score / 400);
                        var Qfoe  = Math.pow(10, foec.score  / 400);
                        var Euser = Quser/(Quser+Qfoe);
                        var Efoe  = Qfoe/(Qfoe+Quser);
                        var Suser = d.user_score / (d.user_score + d.foe_score);
                        var Sfoe  = d.foe_score  / (d.user_score + d.foe_score);
                        userc.score += 16 * (Suser - Euser);
                        foec.score  += 16 * (Sfoe  - Efoe);
                    }
                    _updateOne(gClubs, {"_id": userc._id}, userc);
                    _updateOne(gClubs, {"_id": foec._id}, foec);
                }
            });
        }
    });}});}});
}

function doElo(d) {
    gClubMembers.findOne({
                   'activity': d.activity,
                   'user': d.user}).then(user => {
        if (user) {
            gClubMembers.findOne({
                           'activity': d.activity,
                           'user': d.foe}).then(foe => {
                if (foe) {
                    if (Math.abs(user.score - foe.score) <= 400) {
                        var Quser = Math.pow(10, user.score / 400);
                        var Qfoe  = Math.pow(10, foe.score  / 400);
                        var Euser = Quser/(Quser+Qfoe);
                        var Efoe  = Qfoe/(Qfoe+Quser);
                        var Suser = d.user_score / (d.user_score + d.foe_score);
                        var Sfoe  = d.foe_score  / (d.user_score + d.foe_score);
                        user.score += 32 * (Suser - Euser);
                        foe.score  += 32 * (Sfoe  - Efoe);
                    }
                    if (d.user_score == d.foe_score) {
                        user.draws += 1;
                        foe.draws += 1;
                    } else if (d.user_score > d.foe_score) {
                        user.wins += 1;
                        foe.losses += 1;
                    } else {
                        user.losses += 1;
                        foe.wins += 1;
                    }
                    _updateOne(gClubMembers, {"_id": user._id}, user);
                    _updateOne(gClubMembers, {"_id": foe._id}, foe);
                }
            });
        }
    });
}

app.post('/efe/login', function(req, res) {
    try {
        gUsers.findOne({"userl": req.body.user.toLowerCase()}).then(d => {
            try {
                if (d) {
                    var s = bcrypt.compareSync(req.body.pass, d.pass);
                    if (s) {
                        var _t = (new Date()).getTime() + TOKEN_TTL;
                        d.expiration = _t;
                        d.token = hash.sha256().update(d._id+_t).digest('hex');
                        _updateOne(gUsers, {"_id": d._id}, d).then(() => {
                            res.json({'status': true,
                                      'token': d.token,
                                      'user': d.user,});
                        });
                        return;
                    }
                }
            } catch(err) {
                console.log(err);
            }
            res.json({'status': false});
            return;
        }).catch(err => {
            console.log(err);
            res.json({'status': false});
        });
    } catch(err) {
        console.log(err);
        res.json({'status': false});
        return
    }

});

app.post('/efe/score', function(req, res) {
    console.log(req.body.id);
    gUsers.findOne({'userl': req.body.user.toLowerCase(), 'token': req.body.token}).then(_good => {
        if (!_good) {
            res.json({'status': false});
            return;
        }
        gChallenges.findOne({"_id": new ObjectId(req.body.id)}).then(d => {
            if (d) {
                console.log(d);
                console.log(req.body);
                if (d.status == 'open') {
                    if (req.body.user == d.user) {
                        d.user_score = parseFloat(req.body.userscore);
                        d.foe_score = parseFloat(req.body.foescore);
                    } else {
                        d.foe_score = parseFloat(req.body.userscore);
                        d.user_score = parseFloat(req.body.foescore);
                    }
                    d.status = req.body.user;
                    _updateOne(gChallenges, {"_id": d._id}, d).then(() => {
                        res.json({'status': false});
                    });
                } else if (d.status == 'closed'){
                    res.json({'status': true});
                } else if (d.status == req.body.user) {
                    if (req.body.user == d.user) {
                        d.user_score = parseFloat(req.body.userscore);
                        d.foe_score = parseFloat(req.body.foescore);
                        _updateOne(gChallenges, {"_id": d._id}, d).then(() => {
                            res.json({'status': false});
                        });
                    } else {
                        d.foe_score = parseFloat(req.body.userscore);
                        d.user_score = parseFloat(req.body.foescore);
                        _updateOne(gChallenges, {"_id": d._id}, d).then(() => {
                            res.json({'status': false});
                        });
                    }
                } else if (d.status != req.body.user) {
                    if (req.body.user == d.user) {
                        if (d.user_score == req.body.userscore && 
                            d.foe_score == req.body.foescore) {
                            d.status = 'closed';
                            doElo(d);
                            doClubElo(d);
                            _updateOne(gChallenges, {"_id": d._id}, d).then(() => {
                                res.json({'status': true});
                            });
                        } else {
                            res.json({'status': false});
                        }
                    } else {
                        if (d.foe_score == req.body.userscore &&
                            d.user_score == req.body.foescore) {
                            d.status = 'closed';
                            doElo(d);
                            doClubElo(d);
                            _updateOne(gChallenges, {"_id": d._id}, d).then(() => {
                                res.json({'status': true});
                            });
                        } else {
                            res.json({'status': false});
                        }
                    }
                } else {
                    res.json({'status': false});
                }
            } else {
                res.json({'status': false});
            }
        });
    });
});

app.post('/efe/newchallenge', function(req, res) {
    gUsers.findOne({'userl': req.body.user.toLowerCase(), 'token': req.body.token}).then(_good => {
        if (!_good) {
            res.json({'status': false});
            return;
        }
        gChallenges.insertOne( {'user'       : req.body.user,
                             'foe'        : req.body.foe,
                             'activity'   : req.body.activity,
                             'status'     : 'open',
                             'user_score' : 0,
                             'foe_score'  : 0}).then(d => {
            res.json({'status': true, 'id': d.insertedId});
        }).catch(err => {
            res.json({'status': false});
        });
    });
});

app.post('/efe/challenges', function(req, res) {
    gUsers.findOne({'userl': req.body.user.toLowerCase(), 'token': req.body.token}).then(_good => {
        if (!_good) {
            res.json({'status': false});
            return;
        }
        gChallenges.find( {$or:[
                               {'user' : req.body.user,
                                'status': {$not: {$eq: 'closed'}}},
                               {'foe'  : req.body.user,
                                'status': {$not: {$eq: 'closed'}}},
                               ]}).toArray().then(d => {
            if (d) {
                res.json({'status': true, 'challenges': d});
            } else {
                res.json({'status': false});
            }
        }).catch(e => {
            res.json({'status': false});
        });
    });
});

app.post('/efe/unfriend', function(req, res) {
    gUsers.findOne({'userl': req.body.user.toLowerCase(), 'token': req.body.token}).then(_good => {
        if (!_good) {
            res.json({'status': false});
            return;
        }
        gFriends.deleteMany({'user': req.body.user, 'friend': req.body.foe}).then(() => {
            res.json({'status': true});
        });
    });
});

app.post('/efe/friends', function(req, res) {
    gUsers.findOne({'userl': req.body.user.toLowerCase(), 'token': req.body.token}).then(_good => {
        if (!_good) {
            res.json({'status': false});
            return;
        }
        gFriends.insertOne({'user': req.body.user, 'friend': req.body.friend}).then(() => {
            res.json({'status': true});
        });
    });
});

app.post('/efe/friendlist', function(req, res) {
    gUsers.findOne({'userl': req.body.user.toLowerCase(), 'token': req.body.token}).then(_good => {
        if (!_good) {
            res.json({'status': false});
            return;
        }
        gFriends.find({"user": req.body.user}).toArray().then(d => {
            if (d) {
                res.json({'status': true, 'friends': d});
            } else {
                res.json({'status': false});
            }
        }).catch(e => {
            res.json({'status': false});
        });
    });
});

app.post('/efe/activities', function(req, res) {
    gUsers.findOne({'userl': req.body.user.toLowerCase(), 'token': req.body.token}).then(_good => {
        if (!_good) {
            res.json({'status': false});
            return;
        }
        gActivities.insertOne({'name': req.body.name}).then(() => {
            res.json({'status': true});
        });
    });
});

app.get('/efe/activities', function(req, res) {
    gActivities.find().toArray().then(d => {
        if (d) {
            res.json({'status': true, 'activities': d});
        } else {
            res.json({'status': false});
        }
    }).catch(e => {
        res.json({'status': false});
    });
})

app.get('/efe/clubmembers/:activity/:club', function(req, res) {
    gClubMembers.find({'activity': req.params.activity,
                       'club': req.params.club}).toArray().then(d => {
        if (d) {
            res.json({'status': true, 'members': d});
        } else {
            res.json({'status': false});
        }
    }).catch(e => {
        res.json({'status': false});
    });
});

app.get('/efe/myclubs/:user', function(req, res) {
    gClubMembers.find({'user': req.params.user}).toArray().then(d => {
        if (d) {
            res.json({'status': true, 'clubs': d});
        } else {
            res.json({'status': false});
        }
    }).catch(e => {
        res.json({'status': false});
    });
});

app.post('/efe/joinclub', function(req, res) {
    gUsers.findOne({'userl': req.body.user.toLowerCase(), 'token': req.body.token}).then(_good => {
        if (!_good) {
            res.json({'status': false});
            return;
        }
        gClubMembers.findOne({'user': req.body.user,
                              'activity': req.body.activity}).then(d => {
            console.log(d);
            if (!d) {
                gClubMembers.insertOne({'club': req.body.club,
                   'activity': req.body.activity,
                   'user': req.body.user,
                   'score': 1000,
                   'wins': 0,
                   'losses': 0,
                   'draws': 0,}).then(() => {
                    res.json({'status': true});
                });
            } else {
                gClubMembers.deleteOne({"_id": d._id}).then(() => {
                    gClubMembers.insertOne({'club': req.body.club,
                       'activity': req.body.activity,
                       'user': req.body.user,
                       'score': 1000,
                       'wins': 0,
                       'losses': 0,
                       'draws': 0,}).then(() => {
                           res.json({'status': true});
                       });
                });
            }
        });
    });
});

app.post('/efe/clubs', function(req, res) {
    gUsers.findOne({'userl': req.body.user.toLowerCase(), 'token': req.body.token}).then(_good => {
        if (!_good) {
            res.json({'status': false});
            return;
        }
        gClubs.insertOne({'name': req.body.name,
                       'activity': req.body.activity,
                       'location': req.body.location,
                       'description': req.body.description,
                       'creator': req.body.user,
                       'score': 1000,}).then(() => {
            res.json({'status': true});
        });
    });
});

app.get('/efe/clubs/:activity', function(req, res) {
    gClubs.find({'activity': req.params.activity}).toArray().then(d => {
        if (d) {
            res.json({'status': true, 'clubs': d, 'activity': req.params.activity});
        } else {
            res.json({'status': false});
        }
    }).catch(e => {
        res.json({'status': false});
    });
});

app.post('/efe/register', function(req, res) {
    let nuser = req.body.user.toLowerCase();
    gUsers.findOne({'userl': nuser}).then(d => {
        console.log(d);
        if (!d) {
            var salt = bcrypt.genSaltSync();
            var h = bcrypt.hashSync(req.body.pass, bcrypt.genSaltSync());
            gUsers.insertOne( {'user' : req.body.user,
                            'email': req.body.email,
                            'userl': nuser,
                            'pass' : h} ).then(() => {
                res.json({'status': true});
            });
        } else {
            res.json({'status': false});
        }
    }).catch(e => {
        console.log(e);
        res.json({'status': false});
    });
});
