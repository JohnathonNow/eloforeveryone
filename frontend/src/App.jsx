import React, { useState, useEffect } from 'react';
import axios from 'axios';

const API_BASE = 'http://localhost:3111/efe';

export default function App() {
  const [page, setPage] = useState('startpage');
  const [user, setUser] = useState('');
  const [token, setToken] = useState('');

  // Global State Equivalent
  const [selFriend, setSelFriend] = useState('');
  const [selAct, setSelAct] = useState('');
  const [selClub, setSelClub] = useState('');
  const [chalId, setChalId] = useState('');
  const [foe, setFoe] = useState('');

  // Data
  const [challenges, setChallenges] = useState([]);
  const [friends, setFriends] = useState([]);
  const [activities, setActivities] = useState([]);
  const [clubs, setClubs] = useState([]);
  const [myClubs, setMyClubs] = useState([]);
  const [clubInfo, setClubInfo] = useState([]);

  // Forms
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [regUser, setRegUser] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPass1, setRegPass1] = useState('');
  const [regPass2, setRegPass2] = useState('');
  const [afUser, setAfUser] = useState('');
  const [acName, setAcName] = useState('');
  const [acDesc, setAcDesc] = useState('');
  const [acLoc, setAcLoc] = useState('');
  const [myScore, setMyScore] = useState(0);
  const [theirScore, setTheirScore] = useState(0);

  const toast = (msg) => alert(msg);

  const jump = (newpage) => {
    setPage(newpage);
  };

  const jumpi = (newpage) => {
    if (page !== 'startpage' && page !== 'registerpage') {
      jump(newpage);
    }
  };

  const doLogin = async (usr = loginUser, pwd = loginPass) => {
    try {
      const res = await axios.post(`${API_BASE}/login`, { user: usr, pass: pwd });
      if (res.data.status) {
        setToken(res.data.token);
        setUser(res.data.user);
        toast("Logged In!");
        jump('mainpage');
      } else {
        toast("Login Failed!");
      }
    } catch (e) {
      toast("Error logging in");
    }
  };

  const doRegister = async () => {
    if (regPass1 !== regPass2) {
      toast("You entered two different passwords.");
      return;
    }
    try {
      const res = await axios.post(`${API_BASE}/register`, { user: regUser, email: regEmail, pass: regPass1 });
      if (res.data.status) {
        setLoginUser(regUser);
        setLoginPass(regPass1);
        setTimeout(() => doLogin(regUser, regPass1), 500); // pass the variables explicitly to avoid closure issues
      } else {
        toast("Registration failed - perhaps the name is taken?");
      }
    } catch (e) {
      toast("Error registering");
    }
  };

  // Loaders
  useEffect(() => {
    if (page === 'mainpage') {
      axios.post(`${API_BASE}/challenges`, { user, token }).then(res => {
        if (res.data.status) setChallenges(res.data.challenges || []);
      });
    } else if (page === 'friendpage') {
      axios.post(`${API_BASE}/friendlist`, { user, token }).then(res => {
        if (res.data.status) setFriends(res.data.friends || []);
      });
    } else if (page === 'actpage' || page === 'prematchpage') {
      axios.get(`${API_BASE}/activities`).then(res => {
        if (res.data.status) setActivities(res.data.activities || []);
      });
    } else if (page === 'actclubpage') {
      axios.get(`${API_BASE}/clubs/${selAct}`).then(res => {
        if (res.data.status) {
          let sorted = res.data.clubs || [];
          sorted.sort((a, b) => parseFloat(b.score) - parseFloat(a.score));
          setClubs(sorted);
        }
      });
    } else if (page === 'actclubinfopage') {
      axios.get(`${API_BASE}/clubmembers/${selAct}/${selClub}`).then(res => {
        if (res.data.status) {
          let sorted = res.data.members || [];
          sorted.sort((a, b) => parseFloat(b.score) - parseFloat(a.score));
          setClubInfo(sorted);
        }
      });
    } else if (page === 'clubpage') {
      axios.get(`${API_BASE}/myclubs/${user}`).then(res => {
        if (res.data.status) setMyClubs(res.data.clubs || []);
      });
    } else if (page === 'userinfopage') {
      axios.get(`${API_BASE}/myclubs/${selFriend}`).then(res => {
        if (res.data.status) setMyClubs(res.data.clubs || []); // reuse myclubs state for friend's clubs view
      });
    }
  }, [page, user, token, selAct, selClub, selFriend]);

  const onChal = (chal) => {
    setSelAct(chal.activity);
    setChalId(chal._id);
    if (user === chal.user) {
      setFoe(chal.foe);
      setMyScore(chal.user_score || 0);
      setTheirScore(chal.foe_score || 0);
    } else {
      setFoe(chal.user);
      setMyScore(chal.foe_score || 0);
      setTheirScore(chal.user_score || 0);
    }
    jump('matchpage');
  };

  const issueChallenge = async (actName) => {
    setSelAct(actName);
    try {
      const res = await axios.post(`${API_BASE}/newchallenge`, {
        user, token, activity: actName, foe: selFriend
      });
      if (res.data.status) {
        setChalId(res.data.id);
        setFoe(selFriend);
        setMyScore(0);
        setTheirScore(0);
        jump('matchpage');
      }
    } catch (e) {
      toast("Failed to issue challenge");
    }
  };

  const sendScore = async () => {
    try {
      const res = await axios.post(`${API_BASE}/score`, {
        user, token, activity: selAct, id: chalId, foe, userscore: myScore, foescore: theirScore
      });
      if (res.data.status) {
        jump("mainpage");
      } else {
        toast("Resubmit when you both have entered the same scores.");
        jump("matchpage");
      }
    } catch(e) {}
  };

  const addFriend = async () => {
    try {
      const res = await axios.post(`${API_BASE}/friends`, { user, token, friend: afUser });
      if (res.data.status) jump("friendpage");
    } catch(e){}
  };

  const unfriend = async () => {
    try {
      const res = await axios.post(`${API_BASE}/unfriend`, { user, token, foe: selFriend });
      if (res.data.status) jump("friendpage");
    } catch(e){}
  };

  const createClub = async () => {
    try {
      const res = await axios.post(`${API_BASE}/clubs`, {
        user, token, activity: selAct, description: acDesc, name: acName, location: acLoc
      });
      if (res.data.status) jump("actclubpage");
    } catch(e){}
  };

  const joinClub = async () => {
    try {
      const res = await axios.post(`${API_BASE}/joinclub`, {
        user, token, club: selClub, activity: selAct
      });
      if (res.data.status) jump("actclubinfopage");
    } catch(e){}
  };


  return (
    <div className='screen'>
      <h1>Elo for Everything</h1>

      {page === 'startpage' && (
        <div className='page'>
          <h2>Login</h2>
          <label>Username:</label>
          <input type="text" value={loginUser} onChange={e => setLoginUser(e.target.value)} /><br />
          <label>Password:</label>
          <input type="password" value={loginPass} onChange={e => setLoginPass(e.target.value)} /><br />
          <br className="clearFloat" />
          <div onClick={() => doLogin(loginUser, loginPass)} className='button'>Login</div>
          <div onClick={() => jump('registerpage')} className='button'>Register</div>
        </div>
      )}

      {page === 'registerpage' && (
        <div className='page'>
          <h2>Register</h2>
          <label>Username:</label>
          <input type="text" value={regUser} onChange={e => setRegUser(e.target.value)} /><br />
          <label>Email:</label>
          <input type="text" value={regEmail} onChange={e => setRegEmail(e.target.value)} /><br />
          <label>Password:</label>
          <input type="password" value={regPass1} onChange={e => setRegPass1(e.target.value)} /><br />
          <label>Confirmation:</label>
          <input type="password" value={regPass2} onChange={e => setRegPass2(e.target.value)} /><br />
          <br className="clearFloat" />
          <div onClick={() => jump('startpage')} className='button'>Back</div>
          <div onClick={doRegister} className='button'>Register</div>
        </div>
      )}

      {page === 'mainpage' && (
        <div className='page'>
          <h2>Home</h2>
          <div className='view'>
            {challenges.length === 0 && 'Loading Matches...'}
            {challenges.map((chal, i) => {
              const displayName = chal.foe === user ? chal.user : chal.foe;
              return (
                <div key={i} className='friend' onClick={() => onChal(chal)}>
                  {displayName} - {chal.activity}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {page === 'friendpage' && (
        <div className='page'>
          <h2>Friends</h2>
          <div className='view'>
            {friends.length === 0 && 'Loading Friends...'}
            {friends.map((f, i) => (
              <div key={i} className='friend' onClick={() => { setSelFriend(f.friend); jump('userinfopage'); }}>
                {f.friend}
              </div>
            ))}
          </div>
          <div onClick={() => jump("afpage")} className='button'>Add Friend</div>
        </div>
      )}

      {page === 'afpage' && (
        <div className='page'>
          <h2>Add Friend</h2>
          <label>Username:</label>
          <input type="text" value={afUser} onChange={e => setAfUser(e.target.value)} /><br />
          <br className="clearFloat" />
          <div onClick={addFriend} className='button'>Add Friend</div>
        </div>
      )}

      {page === 'clubpage' && (
        <div className='page'>
          <h2>Clubs</h2>
          <div className='view'>
            {myClubs.length === 0 && 'Loading Clubs...'}
            {myClubs.map((c, i) => (
              <div key={i} className='friend' onClick={() => { setSelClub(c.club); setSelAct(c.activity); jump('actclubinfopage'); }}>
                {c.activity}: {c.club}
              </div>
            ))}
          </div>
        </div>
      )}

      {page === 'actpage' && (
        <div className='page'>
          <h2>Activities</h2>
          <div className='view'>
            {activities.length === 0 && 'Loading Activities...'}
            {activities.map((act, i) => (
              <div key={i} className='friend' onClick={() => { setSelAct(act.name); jump('actclubpage'); }}>
                {act.name}
              </div>
            ))}
          </div>
        </div>
      )}

      {page === 'actclubpage' && (
        <div className='page'>
          <h2>Clubs for Activity</h2>
          <div className='view'>
            <div id="container2">
              <div>Club</div><div>Rating</div>
            </div>
            {clubs.map((c, i) => (
              <div key={i} className='friend' onClick={() => { setSelClub(c.name); jump('actclubinfopage'); }}>
                <div id="container2">
                  <div>{c.name}</div><div>{parseFloat(c.score).toFixed(0)}</div>
                </div>
              </div>
            ))}
          </div>
          <div onClick={() => jump("newclubpage")} className='button'>Create Club</div>
        </div>
      )}

      {page === 'newclubpage' && (
        <div className='page'>
          <h2>Add Club</h2>
          <label>Name:</label>
          <input type="text" value={acName} onChange={e => setAcName(e.target.value)} /><br />
          <label>Description:</label>
          <input type="text" value={acDesc} onChange={e => setAcDesc(e.target.value)} /><br />
          <label>Location:</label>
          <input type="text" value={acLoc} onChange={e => setAcLoc(e.target.value)} /><br />
          <br className="clearFloat" />
          <div onClick={createClub} className='button'>Create</div>
        </div>
      )}

      {page === 'actclubinfopage' && (
        <div className='page'>
          <h2>Club</h2>
          <div className='view'>
            <div id="container">
              <div>User</div><div>Wins</div><div>Losses</div><div>Draws</div><div>Rating</div>
            </div>
            {clubInfo.map((info, i) => (
              <div key={i} className='friend' onClick={() => { setSelFriend(info.user); jump('userinfopage'); }}>
                <div id="container">
                  <div>{info.user}</div><div>{info.wins}</div><div>{info.losses}</div><div>{info.draws}</div><div>{parseFloat(info.score).toFixed(0)}</div>
                </div>
              </div>
            ))}
          </div>
          <div onClick={joinClub} className='button'>Join Club</div>
        </div>
      )}

      {page === 'prematchpage' && (
        <div className='page'>
          <h2>Challenge In?</h2>
          <div className='view'>
            {activities.length === 0 && 'Loading Activities...'}
            {activities.map((act, i) => (
              <div key={i} className='friend' onClick={() => issueChallenge(act.name)}>
                {act.name}
              </div>
            ))}
          </div>
        </div>
      )}

      {page === 'matchpage' && (
        <div className='page'>
          <h2>Match Against Friend</h2>
          <div className='view' id='matchresults'>
            <label>My Score:</label>
            <input type="text" value={myScore} onChange={e => setMyScore(e.target.value)} /><br />
            <label>Their Score:</label>
            <input type="text" value={theirScore} onChange={e => setTheirScore(e.target.value)} /><br />
            <br className="clearFloat" />
          </div>
          <div onClick={sendScore} className='button'>Submit</div>
        </div>
      )}

      {page === 'userinfopage' && (
        <div className='page'>
          <h2>User: {selFriend}</h2>
          <div className='view'>
            {myClubs.length === 0 && 'Loading User Info...'}
            {myClubs.map((c, i) => (
              <div key={i} className='friend' onClick={() => { setSelClub(c.club); setSelAct(c.activity); jump('actclubinfopage'); }}>
                {c.activity}: {c.club}
              </div>
            ))}
          </div>
          <div onClick={() => jump('prematchpage')} className='button'>Challenge</div>
          <div onClick={unfriend} className='button'>Unfriend</div>
        </div>
      )}

      <div className={`bottom ${page === 'startpage' || page === 'registerpage' ? 'bsd' : ''}`} id="bottom">
        <div className='buttonsmall' onClick={() => jumpi("actpage")}>Activities</div>
        <div className='buttonsmall' onClick={() => jumpi("clubpage")}>Clubs</div>
        <div className='buttonsmall' onClick={() => jumpi("friendpage")}>Friends</div>
        <div className='buttonsmall' onClick={() => jumpi("mainpage")}>Home</div>
      </div>
    </div>
  );
}
