/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unnecessary-type-assertion */
/* eslint-disable prettier/prettier */
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import * as bcrypt from 'bcrypt';
import { Tokens } from './interfaces/tokens.interface';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
  ) {}

  async register(email: string, password: string, name?: string): Promise<Tokens> {
    const existingUser = await this.usersService.findByEmail(email);
    if (existingUser) throw new UnauthorizedException('Email already registered');

    const user = await this.usersService.createUser(email, password, name);
    return this.generateTokens(user._id as string, user.email as string);
  }

  async login(email: string, password: string): Promise<Tokens> {
    const user = await this.usersService.findByEmail(email);
    if (!user) throw new UnauthorizedException('Invalid email or password');

    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) throw new UnauthorizedException('Invalid email or password');

    return this.generateTokens(user._id as string, user.email as string);
  }

  private async generateTokens(userId: string, email: string): Promise<Tokens> {
    const payload = { sub: userId, email };
    const access_token = await this.jwtService.signAsync(payload as any, {
      secret: process.env.JWT_SECRET,
      expiresIn : Number(process.env.ACCESS_TOKEN_EXPIRES_IN) || 15 * 60 * 1000,
    });
    const refresh_token = await this.jwtService.signAsync(payload as any, {
      secret: process.env.JWT_REFRESH_SECRET,
      expiresIn : Number(process.env.REFRESH_TOKEN_EXPIRES_IN) || 7 * 24 * 60 * 60 * 1000,
    });
    return { access_token, refresh_token };
  }

  async refreshTokens(refreshToken: string) {
    try {
      const payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET,
      });
      const newAccessToken = this.jwtService.sign(
        { userId: payload.userId, email: payload.email },
        {
          secret: process.env.JWT_SECRET,
          expiresIn: '15m',
        },
      );
 
 
      return {
        access_token: newAccessToken,
      };
    } catch (error : any) {
      console.error('Error refreshing tokens:', error.message);
      throw new UnauthorizedException('Invalid refresh token');
    }
  }
 
}
